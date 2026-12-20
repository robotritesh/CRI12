import React, { useState } from 'react';
import { X, Send, MessageCircle, User, Phone, Calendar, ShoppingCart, Gift, Clock, FileText } from 'lucide-react';

const WhatsAppSendModal = ({ contact, onClose }) => {
  const [selected, setSelected] = useState([]);
  const [customMsg, setCustomMsg] = useState('');
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);

  const toggleOption = (key) => {
    setSelected(prev => prev.includes(key) ? prev.filter(k => k !== key) : [...prev, key]);
  };

  const buildMessage = () => {
    let parts = [`Namaste *${contact.name || 'Customer'}* 🙏`];
    parts.push(`\n*DEMO CRM* se message:`);

    if (selected.includes('contact')) {
      parts.push(`\n📋 *Contact Details*`);
      if (contact.phone) parts.push(`📞 Phone: ${contact.phone}`);
      if (contact.email) parts.push(`📧 Email: ${contact.email}`);
    }
    if (selected.includes('status')) {
      parts.push(`\n📊 *Status*: ${contact.status || 'New Lead'}`);
    }
    if (selected.includes('followup')) {
      const timePart = contact.followUpTime || contact.time ? ` at ${contact.followUpTime || contact.time}` : '';
      parts.push(`\n⏰ *Follow Up Date*: ${contact.expirationDate || 'Not set'}${timePart}`);
      parts.push(`Aapke saath followup karna tha, please contact karein.`);
    }
    if (selected.includes('freetrial')) {
      parts.push(`\n🎁 *Free Trial*`);
      parts.push(`Trial Date: ${contact.expirationDate || 'N/A'}`);
      parts.push(`Aapka free trial active hai, koi sawaal ho toh batayein!`);
    }
    if (selected.includes('salesorder')) {
      parts.push(`\n🛒 *Sales Order*`);
      if (contact.amount) parts.push(`Amount: ₹${contact.amount}`);
      if (contact.approvalStatus) parts.push(`Status: ${contact.approvalStatus}`);
    }
    if (selected.includes('assigned')) {
      parts.push(`\n👤 *Your Executive*: ${contact.assignedTo || 'Team DEMO'}`);
    }
    if (customMsg.trim()) {
      parts.push(`\n💬 *Message*:\n${customMsg.trim()}`);
    }
    parts.push(`\n\n_AR INFOTECH | 8641056374 / 9893424244_`);
    return parts.join('\n');
  };

  const handleSend = async () => {
    if (selected.length === 0 && !customMsg.trim()) {
      alert('Kuch select karo ya message likho!');
      return;
    }
    const phone = (contact.phone || '').replace(/\D/g, '').slice(-10);
    if (!phone || phone.length < 10) {
      alert('Valid phone number nahi hai!');
      return;
    }
    setSending(true);
    const message = buildMessage();
    try {
      const res = await fetch('/api/whatsapp/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          to: '91' + phone,
          message,
          agentName: JSON.parse(sessionStorage.getItem('loggedUser') || '{}')?.username || 'Agent'
        })
      });
      const data = await res.json();
      if (data.success) {
        setSent(true);
        setTimeout(() => onClose(), 2000);
      } else {
        alert('Send failed: ' + (data.error || 'Unknown error'));
      }
    } catch(e) {
      alert('Error: ' + e.message);
    }
    setSending(false);
  };

  const options = [
    { key: 'contact', icon: <User size={16}/>, label: 'Contact Details', desc: 'Naam, phone, email' },
    { key: 'status', icon: <FileText size={16}/>, label: 'Current Status', desc: contact.status || 'New Lead' },
    { key: 'followup', icon: <Clock size={16}/>, label: 'Follow Up Reminder', desc: 'Date aur reminder' },
    { key: 'freetrial', icon: <Gift size={16}/>, label: 'Free Trial Info', desc: 'Trial details' },
    { key: 'salesorder', icon: <ShoppingCart size={16}/>, label: 'Sales Order', desc: `₹${contact.amount || 'N/A'}` },
    { key: 'assigned', icon: <Phone size={16}/>, label: 'Executive Name', desc: contact.assignedTo || 'Team' },
  ];

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.7)', zIndex: 999999, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div style={{ background: 'var(--bg-secondary)', border: '1px solid #25D366', borderRadius: '16px', width: '480px', maxHeight: '90vh', overflow: 'hidden', display: 'flex', flexDirection: 'column', boxShadow: '0 8px 32px rgba(37,211,102,0.3)' }}>

        {/* Header */}
        <div style={{ padding: '16px 20px', background: 'linear-gradient(135deg,#25D366,#128C7E)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <MessageCircle size={22} color="white" />
            <div>
              <div style={{ color: 'white', fontWeight: '800', fontSize: '0.95rem' }}>WHATSAPP SEND</div>
              <div style={{ color: 'rgba(255,255,255,0.8)', fontSize: '0.75rem' }}>{contact.name} • +91{(contact.phone||'').slice(-10)}</div>
            </div>
          </div>
          <button onClick={onClose} style={{ background: 'rgba(255,255,255,0.2)', border: 'none', borderRadius: '8px', padding: '6px 10px', color: 'white', cursor: 'pointer', fontWeight: '700' }}>✕</button>
        </div>

        <div style={{ padding: '20px', overflowY: 'auto', flex: 1 }}>
          {sent ? (
            <div style={{ textAlign: 'center', padding: '40px', color: '#25D366' }}>
              <div style={{ fontSize: '48px', marginBottom: '16px' }}>✅</div>
              <div style={{ fontWeight: '800', fontSize: '1.1rem' }}>Message Sent!</div>
            </div>
          ) : (
            <>
              <div style={{ marginBottom: '16px', fontSize: '0.8rem', color: 'var(--text-secondary)', fontWeight: '600', letterSpacing: '1px' }}>KYA BHEJEIN?</div>

              {/* Options */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '16px' }}>
                {options.map(opt => (
                  <div
                    key={opt.key}
                    onClick={() => toggleOption(opt.key)}
                    style={{
                      padding: '12px 16px', borderRadius: '10px', cursor: 'pointer',
                      border: selected.includes(opt.key) ? '1px solid #25D366' : '1px solid var(--border-color)',
                      background: selected.includes(opt.key) ? 'rgba(37,211,102,0.1)' : 'var(--bg-color)',
                      display: 'flex', alignItems: 'center', gap: '12px', transition: 'all 0.2s'
                    }}
                  >
                    <div style={{ width: '20px', height: '20px', borderRadius: '50%', border: selected.includes(opt.key) ? '2px solid #25D366' : '2px solid var(--border-color)', background: selected.includes(opt.key) ? '#25D366' : 'transparent', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                      {selected.includes(opt.key) && <span style={{ color: 'white', fontSize: '12px' }}>✓</span>}
                    </div>
                    <div style={{ color: selected.includes(opt.key) ? '#25D366' : 'var(--text-secondary)' }}>{opt.icon}</div>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontWeight: '700', fontSize: '0.85rem', color: 'var(--text-primary)' }}>{opt.label}</div>
                      <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>{opt.desc}</div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Custom Message */}
              <div style={{ marginBottom: '16px' }}>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', fontWeight: '600', letterSpacing: '1px', marginBottom: '8px' }}>CUSTOM MESSAGE (OPTIONAL)</div>
                <textarea
                  value={customMsg}
                  onChange={e => setCustomMsg(e.target.value)}
                  placeholder="Koi aur message likhein..."
                  rows={3}
                  style={{ width: '100%', background: 'var(--bg-color)', border: '1px solid var(--border-color)', borderRadius: '10px', padding: '12px', color: 'var(--text-primary)', fontSize: '0.85rem', outline: 'none', resize: 'none', boxSizing: 'border-box', fontFamily: 'inherit' }}
                />
              </div>

              {/* Preview */}
              {(selected.length > 0 || customMsg) && (
                <div style={{ background: 'rgba(37,211,102,0.05)', border: '1px solid rgba(37,211,102,0.2)', borderRadius: '10px', padding: '12px', marginBottom: '16px' }}>
                  <div style={{ fontSize: '0.72rem', color: '#25D366', fontWeight: '700', marginBottom: '8px', letterSpacing: '1px' }}>PREVIEW</div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', whiteSpace: 'pre-wrap', lineHeight: 1.6 }}>{buildMessage()}</div>
                </div>
              )}

              {/* Send Button */}
              <button
                onClick={handleSend}
                disabled={sending}
                style={{ width: '100%', padding: '14px', background: sending ? '#128C7E' : '#25D366', border: 'none', borderRadius: '10px', color: 'white', fontWeight: '800', fontSize: '0.9rem', cursor: sending ? 'not-allowed' : 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', transition: 'all 0.2s' }}
              >
                <Send size={18} />
                {sending ? 'Sending...' : 'Send WhatsApp Message'}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default WhatsAppSendModal;
