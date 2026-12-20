import { UserAgent, Registerer, Inviter, SessionState } from 'sip.js';

class SipService {
  constructor() {
    this.userAgent = null;
    this.registerer = null;
    this.session = null;
    this.stateListeners = new Set();
    this.onIncomingCall = null; // callback for incoming call UI
    this.mediaRecorder = null;
    this.recordedChunks = [];
    this.audioCtx = null;
    
    this.audioElement = null;
    this.registered = false;
  }

  addStateListener(callback) {
    this.stateListeners.add(callback);
  }

  removeStateListener(callback) {
    this.stateListeners.delete(callback);
  }

  _notifyStateChange(state) {
    this.stateListeners.forEach(cb => cb(state));
  }

  async init(dynamicExtension = '', dynamicPassword = '', agentName = '') {
    this.agent = agentName || 'Unknown Agent';
    localStorage.debug = "sip.*"; // Enable SIP.js debug logging for 183 Session Progress tracing

    if (this.userAgent && this.userAgent.state === 'Started') {
      return; // Already connected, just updated the callback
    }

    const domain = import.meta.env.VITE_SIP_DOMAIN || 'localhost';

    // Resolve the default WebSocket proxy path based on window.location to support remote clients
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const defaultWs = `${protocol}//${window.location.host}/ws`;
    
    // Prefer env variable if provided, otherwise use the proxy fallback
    let wsServer = import.meta.env.VITE_SIP_WS_SERVER;
    if (!wsServer) {
      wsServer = defaultWs;
    } else if (window.location.protocol === 'https:' && wsServer.startsWith('ws://')) {
      // Force WSS if on HTTPS page to avoid mixed content
      wsServer = wsServer.replace('ws://', 'wss://');
    }
    
    console.log(`🔌 SIP SERVICE: Connecting to Asterisk via ${wsServer} (Target domain: ${domain})`);

    // Use dynamic user credentials, fallback to .env if not provided
    const username = dynamicExtension || import.meta.env.VITE_SIP_USERNAME || '101';
    const password = dynamicPassword || import.meta.env.VITE_SIP_PASSWORD || 'SIP123ext';

    try {
      const uri = UserAgent.makeURI(`sip:${username}@${domain}`);
      if (!uri) throw new Error("Failed to create URI");

      this.userAgent = new UserAgent({
        uri: uri,
        transportOptions: {
          server: wsServer,
          keepAliveInterval: 15, // Keep connection open to receive BYE instantly
          keepAliveDebounce: 10
        },
        authorizationUsername: username,
        authorizationPassword: password,
        delegate: {
          onInvite: (invitation) => {
            console.log("📞 SIP SERVICE: onInvite triggered!", invitation);

            // Auto-reject call as busy if already on another active call
            if (this.session && this.session.state !== 'Terminated' && this.session.state !== 'Terminating') {
              console.log("📞 SIP SERVICE: Already on call. Auto-rejecting new incoming invitation.");

              try {
                invitation.reject();
              } catch (err) {
                console.error("Failed to reject overlapping call:", err);
              }

              const phoneNum = (invitation.remoteIdentity && invitation.remoteIdentity.uri) ? invitation.remoteIdentity.uri.user : 'Unknown';
              const userStr = sessionStorage.getItem('loggedUser') || localStorage.getItem('loggedUser');
              const loggedUser = userStr ? JSON.parse(userStr) : null;
              const currentAgent = loggedUser?.name || loggedUser?.username || this.agent || 'Unknown Agent';

              this._resolveContactName(phoneNum).then(resolvedName => {
                fetch('/api/calls', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({
                    name: resolvedName,
                    phone: phoneNum,
                    type: 'INCOMING',
                    duration: '00:00',
                    location: 'System Busy',
                    agent: currentAgent,
                    description: 'Missed call (Busy)'
                  })
                }).then(() => window.dispatchEvent(new Event('callsUpdated'))).catch(e => console.error("API POST error:", e));
              });

              return; // EXIT EARLY to protect the active call
            }

            this.session = invitation; // IMPORTANT: Set global session so UI tracks it

            invitation.delegate = {
              onBye: () => {
                console.log("📞 SIP SERVICE: Caller Hung Up (BYE received)");
                if (this.onCallEnded) this.onCallEnded();
                this._notifyStateChange('Terminated');
                this.session = null;
              }
            };

            let callStartTime = null;
            let isAnswered = false;
            let isLogged = false;

            invitation.stateChange.addListener(async (state) => {
              console.log("📞 SIP SERVICE: Incoming call state changed to:", state);

              // Notify UI listeners
              this.stateListeners.forEach(listener => listener(state));

              if (state === 'Establishing') {
                console.log("📞 SIP SERVICE: Receiving Early Media (Incoming)");
                this.attachRemoteAudio(this.session);
              }
              if (state === 'Established') {
                console.log("📞 SIP SERVICE: Call Answered (Incoming)");
                this.attachRemoteAudio(this.session);
                callStartTime = Date.now();
                isAnswered = true;
                setTimeout(() => this.startRecording(), 1000);
              }
              if (state === 'Terminated') {
                if (isLogged) return;
                isLogged = true;

                let duration = '00:00';
                if (callStartTime) {
                  const durationSeconds = Math.floor((Date.now() - callStartTime) / 1000);
                  const mins = Math.floor(durationSeconds / 60).toString().padStart(2, '0');
                  const secs = (durationSeconds % 60).toString().padStart(2, '0');
                  duration = `${mins}:${secs}`;
                }

                const phoneNum = (invitation.remoteIdentity && invitation.remoteIdentity.uri) ? invitation.remoteIdentity.uri.user : 'Unknown';

                const userStr = sessionStorage.getItem('loggedUser') || localStorage.getItem('loggedUser');
                const loggedUser = userStr ? JSON.parse(userStr) : null;
                const currentAgent = loggedUser?.name || loggedUser?.username || this.agent || 'Unknown Agent';

                fetch('/api/calls', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({
                    name: await this._resolveContactName(phoneNum),
                    phone: phoneNum,
                    type: 'INCOMING',
                    duration: duration,
                    location: isAnswered ? 'System Received' : 'Missed',
                    agent: currentAgent,
                    description: isAnswered ? 'Answered call' : 'Missed call'
                  })
                })
                  .then(res => res.json())
                  .then(result => {
                    window.dispatchEvent(new Event('callsUpdated'));
                    if (result.success && result.call && isAnswered) {
                      this.stopRecording(result.call.id);
                    }
                  })
                  .catch(e => console.error("API POST error:", e));
              }
            });

            if (this.onIncomingCall) {
              console.log("📞 SIP SERVICE: Calling onIncomingCall handler...");

              // Tell Asterisk we are ringing so it doesn't drop the call
              try {
                invitation.progress();
              } catch (e) {
                console.warn("Could not send 180 Ringing", e);
              }

              this.onIncomingCall(invitation);
            } else {
              console.warn("📞 SIP SERVICE: No onIncomingCall handler attached. Rejecting.");
              invitation.reject();
            }
          }
        }
      });

      // Listen to UserAgent state changes for automatic connection recovery
      this.userAgent.stateChange.addListener((state) => {
        console.log(`🔌 SIP SERVICE: UserAgent state changed to: ${state}`);
        if (state === 'Disconnected' && true) {
          console.warn("🔌 SIP SERVICE: Disconnected from Asterisk. Re-initializing in 5s...");
          setTimeout(() => {
            if (this.userAgent && this.userAgent.state === 'Disconnected' && true) {
              this.userAgent.start().catch(err => console.error("Failed to restart UserAgent:", err));
            }
          }, 5000);
        }
      });

      await this.userAgent.start();

      this.registerer = new Registerer(this.userAgent);

      // Listen to Registerer state changes to keep extension registered
      this.registerer.stateChange.addListener((state) => {
        console.log(`🔌 SIP SERVICE: Registerer state changed to: ${state}`);
        this.registered = (state === 'Registered');
        if (state === 'Unregistered' && true) {
          console.warn("🔌 SIP SERVICE: Unregistered. Auto-renewing registration...");
          this.registerer.register().catch(err => console.error("Failed to re-register:", err));
        }
      });

      await this.registerer.register();
      
      console.log("🚀 SIP SERVICE: Registered with Asterisk PBX!");
    } catch (err) {
      console.error("⚠️ SIP SERVICE: PBX Server not responding. Registration failed.", err);
      throw err;
    }
    return true;
  }

  _playSimulatedTone(type) {
    if (type === 'ringing') return; // Disable artificial browser ringing tone
    try {
      this._stopSimulatedTone();

      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return;

      this.toneCtx = new AudioContext();

      const playBeep = (duration) => {
        if (!this.toneCtx || this.toneCtx.state === 'closed') return;
        const osc1 = this.toneCtx.createOscillator();
        const osc2 = this.toneCtx.createOscillator();
        const gainNode = this.toneCtx.createGain();

        osc1.frequency.value = 480;
        osc2.frequency.value = 620;

        if (type === 'ringing') {
          osc1.frequency.value = 440;
          osc2.frequency.value = 480;
        }

        gainNode.gain.setValueAtTime(0.08, this.toneCtx.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.005, this.toneCtx.currentTime + duration - 0.05);

        osc1.connect(gainNode);
        osc2.connect(gainNode);
        gainNode.connect(this.toneCtx.destination);

        osc1.start();
        osc2.start();

        osc1.stop(this.toneCtx.currentTime + duration);
        osc2.stop(this.toneCtx.currentTime + duration);
      };

      if (type === 'busy') {
        playBeep(0.5);
        this.toneInterval = setInterval(() => playBeep(0.5), 1000);
      } else if (type === 'failed') {
        playBeep(0.25);
        this.toneInterval = setInterval(() => playBeep(0.25), 500);
      } else if (type === 'ringing') {
        playBeep(1.5);
        this.toneInterval = setInterval(() => playBeep(1.5), 4500);
      }
    } catch (e) {
      console.warn("Failed to play simulated tone:", e);
    }
  }

  _stopSimulatedTone() {
    if (this.toneInterval) {
      clearInterval(this.toneInterval);
      this.toneInterval = null;
    }
    if (this.toneCtx) {
      try {
        this.toneCtx.close();
      } catch { }
      this.toneCtx = null;
    }
  }

  async _resolveContactName(phone, isOutgoing = false) {
    if (!phone || phone === 'Unknown') return 'Unknown';
    try {
      const cleanTarget = String(phone).replace(/\D/g, '');
      if (cleanTarget.length >= 2 && cleanTarget.length <= 5) {
        try {
          const userRes = await fetch('/api/users');
          if (userRes.ok) {
            const users = await userRes.json();
            const userMatch = users.find(u => String(u.extension || '').trim() === cleanTarget);
            if (userMatch) {
              return `${userMatch.name || userMatch.username} (Ext: ${cleanTarget})`;
            }
          }
        } catch (ue) {
          console.warn("Failed resolving user extension:", ue);
        }
      }

      const res = await fetch('/api/contacts');
      const contacts = await res.json();
      const match = contacts.find(c => String(c.phone).replace(/\D/g, '') === cleanTarget);
      return match && match.name ? match.name : (isOutgoing ? (cleanTarget.length <= 5 ? `Extension ${cleanTarget}` : 'Manual Dial') : phone);
    } catch (e) {
      console.error("Failed to resolve contact name:", e);
      return phone;
    }
  }

  _saveMockCallRecord(phone, duration, disposition, description) {
    const userStr = sessionStorage.getItem('loggedUser') || localStorage.getItem('loggedUser');
    const loggedUser = userStr ? JSON.parse(userStr) : null;
    const currentAgent = loggedUser?.name || loggedUser?.username || this.agent || 'Unknown Agent';

    this._resolveContactName(phone, true).then(resolvedName => {
      fetch('/api/calls', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: resolvedName,
          phone: phone,
          type: 'OUTGOING',
          duration: duration,
          location: disposition,
          agent: currentAgent,
          description: `Simulated call: ${description}`
        })
      })
        .then(res => res.json())
        .then(() => {
          window.dispatchEvent(new Event('callsUpdated'));
        })
        .catch(err => console.error("Failed to store mock call record:", err));
    });
  }

  simulateOutgoingCall(targetNumber) {
    if (this.session && this.session.state !== 'Terminated' && this.session.state !== 'Terminating') {
      console.log("Cannot place call: session already active.");
      return;
    }

    console.log("🎙️ SIP SERVICE: Simulating outgoing call to:", targetNumber);

    let callStartTime = null;
    let isLogged = false;

    this._playSimulatedTone('ringback');

    const mockSession = {
      state: 'Establishing',
      remoteIdentity: { uri: { user: String(targetNumber) }, displayName: `Extension ${targetNumber}` },
      stateChange: {
        listeners: new Set(),
        addListener(listener) { this.listeners.add(listener); },
        removeListener(listener) { this.listeners.delete(listener); }
      },
      bye: async () => {
        mockSession.state = 'Terminated';
        this._stopSimulatedTone();
        mockSession.stateChange.listeners.forEach(cb => cb('Terminated'));
      },
      cancel: async () => {
        mockSession.state = 'Terminated';
        this._stopSimulatedTone();
        mockSession.stateChange.listeners.forEach(cb => cb('Terminated'));
      },
      reject: async () => {
        mockSession.state = 'Terminated';
        this._stopSimulatedTone();
        mockSession.stateChange.listeners.forEach(cb => cb('Terminated'));
      }
    };

    mockSession.stateChange.addListener(async (state) => {
      this.stateListeners.forEach(listener => listener(state));

      if (state === 'Established') {
        setTimeout(() => this.startRecording(), 1000);
      }

      if (state === 'Terminated') {
        this._stopSimulatedTone();
        if (isLogged) return;
        isLogged = true;

        let duration = '00:00';
        if (callStartTime) {
          const durationSeconds = Math.max(1, Math.floor((Date.now() - callStartTime) / 1000));
          const mins = Math.floor(durationSeconds / 60).toString().padStart(2, '0');
          const secs = (durationSeconds % 60).toString().padStart(2, '0');
          duration = `${mins}:${secs}`;
        }

        const userStr = sessionStorage.getItem('loggedUser') || localStorage.getItem('loggedUser');
        const loggedUser = userStr ? JSON.parse(userStr) : null;
        const currentAgent = loggedUser?.name || loggedUser?.username || this.agent || 'Unknown Agent';

        const resolvedName = await this._resolveContactName(targetNumber, true);
        fetch('/api/calls', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: resolvedName,
            phone: targetNumber,
            type: 'OUTGOING',
            duration: duration,
            location: 'System Dial',
            agent: currentAgent,
            description: 'Extension Call'
          })
        })
          .then(res => res.json())
          .then(result => {
            window.dispatchEvent(new Event('callsUpdated'));
            if (result.success && result.call) {
              this.stopRecording(result.call.id);
            }
          })
          .catch(e => console.error("API POST error:", e));

        this.session = null;
      }
    });

    this.session = mockSession;
    this._notifyStateChange('Establishing');

    // Simulate answer after 2.5 seconds
    setTimeout(() => {
      if (this.session === mockSession && mockSession.state === 'Establishing') {
        this._stopSimulatedTone();
        mockSession.state = 'Established';
        callStartTime = Date.now();
        mockSession.stateChange.listeners.forEach(cb => cb('Established'));
      }
    }, 2500);

    return mockSession;
  }

  async dial(targetNumber, contactId = null) {
    this.lastDialedNumber = targetNumber;
    this.lastDialedContactId = contactId;

    if (!this.userAgent || !this.registered) {
      console.warn("SIP not registered to PBX. Initiating simulated extension call for testing:", targetNumber);
      return this.simulateOutgoingCall(targetNumber);
    }

    const domain = import.meta.env.VITE_SIP_DOMAIN || 'localhost';
    const targetURI = UserAgent.makeURI(`sip:${targetNumber}@${domain}`);

    this.session = new Inviter(this.userAgent, targetURI, {
      earlyMedia: true, // CRITICAL: This allows 183 Session Progress SDP to be processed
      sessionDescriptionHandlerOptions: {
        iceGatheringTimeout: 2000,
        constraints: { audio: true, video: false },
        peerConnectionConfiguration: {
          iceServers: [{ urls: 'stun:stun.l.google.com:19302' }]
        }
      }
    });

    this.session.delegate = {
      onProgress: (response) => {
        if (response.message.statusCode === 180 || response.message.statusCode === 183) {
          if (this.onCallRinging) this.onCallRinging();
        }
      },
      onBye: () => {
        console.log("📞 SIP SERVICE: Remote BYE Received");
        if (this.onCallEnded) this.onCallEnded();
        this._notifyStateChange('Terminated');
        this.session = null;
      },
      onReject: (response) => {
        console.log("📞 SIP SERVICE: Call Rejected");
        const code = response.message.statusCode;
        const phrase = response.message.reasonPhrase;
        if (this.onCallRejected) this.onCallRejected(code, phrase);
      }
    };

    let startTime = null;
    let isLogged = false;

    this.session.stateChange.addListener((state) => {
      console.log("SIP SESSION STATE =>", state);
      if (state === 'Establishing') {
        console.log("📞 SIP SERVICE: Receiving Early Media");
        this.attachRemoteAudio(this.session);
      }
      if (state === 'Established') {
        console.log("📞 SIP SERVICE: Call Answered");
        this.attachRemoteAudio(this.session);
        startTime = Date.now();
        setTimeout(() => this.startRecording(), 1000);
      }
      if (state === 'Terminated') {
        if (isLogged) return;
        isLogged = true;

        if (startTime) {
          const durationSeconds = Math.floor((Date.now() - startTime) / 1000);
          const mins = Math.floor(durationSeconds / 60).toString().padStart(2, '0');
          const secs = (durationSeconds % 60).toString().padStart(2, '0');
          const duration = `${mins}:${secs}`;

          const userStr = sessionStorage.getItem('loggedUser') || localStorage.getItem('loggedUser');
          const loggedUser = userStr ? JSON.parse(userStr) : null;
          const currentAgent = loggedUser?.name || loggedUser?.username || this.agent || 'Unknown Agent';

          this._resolveContactName(targetNumber, true).then(resolvedName => {
            fetch('/api/calls', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                name: resolvedName,
                phone: targetNumber,
                type: 'OUTGOING',
                duration: duration,
                location: 'System Dial',
                agent: currentAgent,
                description: 'Auto-recorded call'
              })
            })
              .then(res => res.json())
              .then(result => {
                window.dispatchEvent(new Event('callsUpdated'));
                if (result.success && result.call) {
                  this.stopRecording(result.call.id);
                }
              })
              .catch(err => console.error("Failed to store call record:", err));
          });
        }
        this.session = null;
      }
      this._notifyStateChange(state);
    });

    try {
      await this.session.invite();
    } catch (error) {
      this.session = null;
      this._notifyStateChange('Terminated');
      console.error("SIP Invite Failed:", error);

      // Provide user-friendly alerts for common WebRTC failures
      const errorMsg = error.message || error.toString();
      if (errorMsg.includes("NotFoundError") || errorMsg.includes("Requested device not found")) {
        alert("Call Failed: No microphone detected on this PC. Please plug in a headset or microphone.");
      } else if (errorMsg.includes("NotAllowedError") || errorMsg.includes("Permission denied")) {
        alert("Call Failed: Microphone access was denied by your browser.");
      } else {
        alert("Call Failed to connect: " + errorMsg);
      }

      throw error;
    }
  }

  async hangup() {
    if (this.session) {
      const activeSession = this.session;
      this.session = null; // Clear local reference immediately to prevent race conditions

      try {
        if (activeSession.state === SessionState.Established) {
          activeSession.bye().catch(err => console.warn("SIP bye error:", err));
        } else if (activeSession.state === SessionState.Establishing) {
          if (typeof activeSession.cancel === 'function') {
            activeSession.cancel().catch(err => console.warn("SIP cancel error:", err));
          } else if (typeof activeSession.reject === 'function') {
            activeSession.reject().catch(err => console.warn("SIP reject error:", err));
          }
        }
      } catch (e) {
        console.warn("SIP termination error:", e);
      }

      // Force trigger state change to Terminated locally so UI updates instantly
      this._notifyStateChange('Terminated');

      // Manually trigger the listener callbacks registered directly on activeSession.stateChange
      if (activeSession.stateChange && activeSession.stateChange.listeners) {
        activeSession.stateChange.listeners.forEach(cb => {
          try { cb('Terminated'); } catch (e) { }
        });
      }
    }
  }

  async acceptCall(invitation) {
    if (!invitation) return;
    this.session = invitation;

    this.session.stateChange.addListener((state) => {
      if (state === 'Terminated') {
        this.session = null;
      }
      this._notifyStateChange(state);
    });

    await this.session.accept({
      sessionDescriptionHandlerOptions: {
        iceGatheringTimeout: 2000,
        constraints: { audio: true, video: false },
        peerConnectionConfiguration: {
          iceServers: [{ urls: 'stun:stun.l.google.com:19302' }]
        }
      }
    });
  }

  async rejectCall(invitation) {
    if (invitation) {
      await invitation.reject();
    }
  }

  toggleMute(isMuted) {
    if (!this.session || !this.session.sessionDescriptionHandler) return;
    const peerConnection = this.session.sessionDescriptionHandler.peerConnection;
    if (!peerConnection) return;
    peerConnection.getSenders().forEach((sender) => {
      if (sender.track && sender.track.kind === 'audio') {
        sender.track.enabled = !isMuted; // true = unmuted, false = muted
      }
    });
  }

  sendDTMF(tone) {
    if (!this.session || this.session.state !== SessionState.Established || !this.session.sessionDescriptionHandler) return;

    const peerConnection = this.session.sessionDescriptionHandler.peerConnection;
    if (!peerConnection) return;

    const dtmf = peerConnection
      .getSenders()
      .find(sender => sender.track && sender.track.kind === 'audio')?.dtmf;

    if (dtmf) {
      dtmf.insertDTMF(tone);
    }
  }

  attachRemoteAudio(session) {
    try {
      const audio = document.getElementById("remoteAudio");
      if (!audio) {
        console.error("remoteAudio element not found");
        return;
      }
      const sdh = session.sessionDescriptionHandler;
      if (!sdh || !sdh.peerConnection) {
        return;
      }
      const remoteStream = new MediaStream();
      sdh.peerConnection.getReceivers().forEach((receiver) => {
        if (receiver.track) {
          remoteStream.addTrack(receiver.track);
        }
      });
      audio.srcObject = remoteStream;
      audio.play()
        .then(() => console.log("Remote audio playing"))
        .catch((err) => console.error("Audio play error", err));
    } catch (err) {
      console.error("attachRemoteAudio error", err);
    }
  }



  simulateIncomingCall(phoneNumber = '9876543210') {
    if (this.session && this.session.state !== 'Terminated' && this.session.state !== 'Terminating') {
      console.log("Cannot simulate incoming call: session active.");
      return;
    }

    console.log("🎙️ SIP SERVICE: Simulating incoming call from:", phoneNumber);

    let callStartTime = null;
    let isAnswered = false;
    let isLogged = false;

    const mockInvitation = {
      state: 'Establishing',
      remoteIdentity: { uri: { user: phoneNumber }, displayName: 'Simulated Inbound' },
      stateChange: {
        listeners: new Set(),
        addListener(listener) { this.listeners.add(listener); },
        removeListener(listener) { this.listeners.delete(listener); }
      },
      accept: async () => {
        mockInvitation.state = 'Established';
        isAnswered = true;
        callStartTime = Date.now();
        mockInvitation.stateChange.listeners.forEach(cb => cb('Established'));

        // Play simulated audio
        if (this.audioElement) {
          this.audioElement.src = 'https://upload.wikimedia.org/wikipedia/commons/1/1f/Armstrong_Small_Step.ogg';
          this.audioElement.load();
          this.audioElement.play().catch(e => console.warn(e));
        }
      },
      reject: async () => {
        mockInvitation.state = 'Terminated';
        mockInvitation.stateChange.listeners.forEach(cb => cb('Terminated'));
      },
      bye: async () => {
        mockInvitation.state = 'Terminated';
        mockInvitation.stateChange.listeners.forEach(cb => cb('Terminated'));
      },
      cancel: async () => {
        mockInvitation.state = 'Terminated';
        mockInvitation.stateChange.listeners.forEach(cb => cb('Terminated'));
      },
      progress: () => {
        console.log("Simulated 180 Ringing");
      }
    };

    mockInvitation.stateChange.addListener(async (state) => {
      // Notify UI listeners
      this.stateListeners.forEach(listener => listener(state));

      if (state === 'Established') {
        setTimeout(() => this.startRecording(), 1000);
      }

      if (state === 'Terminated') {
        if (isLogged) return;
        isLogged = true;

        let duration = '00:00';
        if (callStartTime) {
          const durationSeconds = Math.floor((Date.now() - callStartTime) / 1000);
          const mins = Math.floor(durationSeconds / 60).toString().padStart(2, '0');
          const secs = (durationSeconds % 60).toString().padStart(2, '0');
          duration = `${mins}:${secs}`;
        }

        const userStr = sessionStorage.getItem('loggedUser') || localStorage.getItem('loggedUser');
        const loggedUser = userStr ? JSON.parse(userStr) : null;
        const currentAgent = loggedUser?.name || loggedUser?.username || this.agent || 'Unknown Agent';

        const resolvedName = await this._resolveContactName(phoneNumber);
        fetch('/api/calls', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: resolvedName,
            phone: phoneNumber,
            type: 'INCOMING',
            duration: duration,
            location: isAnswered ? 'System Received' : 'Missed',
            agent: currentAgent,
            description: isAnswered ? 'Answered call' : 'Missed call'
          })
        })
          .then(res => res.json())
          .then(result => {
            window.dispatchEvent(new Event('callsUpdated'));
            if (result.success && result.call && isAnswered) {
              this.stopRecording(result.call.id);
            }
          })
          .catch(e => console.error("API POST error:", e));

        this.session = null;
      }
    });

    this.session = mockInvitation;

    // Notify incoming call UI
    if (this.onIncomingCall) {
      this.onIncomingCall(mockInvitation);
    }
  }

  startRecording() {
    if (this.simulatorMode) {
      console.log("🎙️ SIP SERVICE: Simulating recording via local microphone.");
      navigator.mediaDevices.getUserMedia({ audio: true }).then(stream => {
        this.recordedChunks = [];
        this.mediaRecorder = new MediaRecorder(stream);
        this.mediaRecorder.ondataavailable = (e) => {
          if (e.data && e.data.size > 0) this.recordedChunks.push(e.data);
        };
        this.mediaRecorder.start();
        console.log("🎙️ SIP SERVICE: Simulation recording started successfully.");
      }).catch(err => {
        console.warn("🎙️ SIP SERVICE: Mic not available for simulation recording:", err);
      });
      return;
    }

    if (!this.session || !this.session.sessionDescriptionHandler) return;
    const pc = this.session.sessionDescriptionHandler.peerConnection;
    if (!pc) return;

    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      this.audioCtx = new AudioCtx();
      const dest = this.audioCtx.createMediaStreamDestination();
      let hasTracks = false;

      // 1. Connect remote stream track (incoming audio)
      pc.getReceivers().forEach(receiver => {
        if (receiver.track && receiver.track.kind === 'audio') {
          const remoteStream = new MediaStream([receiver.track]);
          const source = this.audioCtx.createMediaStreamSource(remoteStream);
          source.connect(dest);

          // CRITICAL: Connect remote caller's audio to agent's physical speakers so they can hear them!
          source.connect(this.audioCtx.destination);

          hasTracks = true;
        }
      });

      // 2. Connect local stream track (outgoing audio)
      pc.getSenders().forEach(sender => {
        if (sender.track && sender.track.kind === 'audio') {
          const localStream = new MediaStream([sender.track]);
          const source = this.audioCtx.createMediaStreamSource(localStream);
          source.connect(dest);
          // Note: Do NOT connect mic source to speakers to avoid audio echo loops
          hasTracks = true;
        }
      });

      if (!hasTracks) {
        console.warn("🎙️ SIP SERVICE: No audio tracks found to record.");
        return;
      }

      this.recordedChunks = [];
      this.mediaRecorder = new MediaRecorder(dest.stream);

      this.mediaRecorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) {
          this.recordedChunks.push(e.data);
        }
      };

      this.mediaRecorder.start();
      console.log("🎙️ SIP SERVICE: Call recording started successfully.");
    } catch (err) {
      console.error("🎙️ SIP SERVICE: Error starting call recording:", err);
    }
  }

  async stopRecording(callId) {
    if (!this.mediaRecorder || this.mediaRecorder.state === 'inactive') return;

    return new Promise((resolve) => {
      this.mediaRecorder.onstop = () => {
        console.log("🎙️ SIP SERVICE: Call recording stopped.");
        const audioBlob = new Blob(this.recordedChunks, { type: 'audio/webm' });

        // Clean up the AudioContext to release system resources
        if (this.audioCtx) {
          this.audioCtx.close().catch(e => console.warn("Failed to close AudioContext:", e));
          this.audioCtx = null;
        }

        // Convert blob to base64
        const reader = new FileReader();
        reader.readAsDataURL(audioBlob);
        reader.onloadend = async () => {
          const base64data = reader.result.split(',')[1];
          try {
            const res = await fetch('/api/recordings/upload', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                callId: callId,
                audio: base64data
              })
            });
            const result = await res.json();
            console.log("🎙️ SIP SERVICE: Recording upload result:", result);
            window.dispatchEvent(new Event('recordingUploaded'));

            // Dispatch a local event to refresh VoiceBox table
            window.dispatchEvent(new Event('callsUpdated'));
            resolve(result);
          } catch (err) {
            console.error("🎙️ SIP SERVICE: Failed to upload base64 recording:", err);
            resolve(null);
          }
        };
      };

      this.mediaRecorder.stop();
    });
  }

  cleanup() {
    if (this.audioCtx) {
      this.audioCtx.close().catch(e => console.warn("Failed to close AudioContext on cleanup:", e));
      this.audioCtx = null;
    }
    if (this.userAgent) {
      this.userAgent.stop();
    }
  }

  /** Returns true if there is an active (Established) SIP call right now */
  isCallActive() {
    return !!(this.session && this.session.state === 'Established');
  }

  /** Returns true if the UA is registered with the PBX */
  isRegistered() {
    return !!this.registered;
  }
}


// Export a singleton instance
const sipService = new SipService();
export default sipService;
