import React, { useState } from 'react';
import ContactsManager from '../components/ContactsManager';
import TrialActivationModal from '../components/TrialActivationModal';

const FreeTrial = () => {
  const [showTrialModal, setShowTrialModal] = useState(false);
  const [prefill, setPrefill] = useState(null);

  return (
    <>
      <ContactsManager 
        title="Free Trial" 
        filterStatus={['FREE TRIAL', 'FREE TRIAL EXPIRED']} 
        showAddButton={false} 
        customAddAction={(data) => {
          setPrefill(data && typeof data === 'object' ? data : null);
          setShowTrialModal(true);
        }}
      />
      <TrialActivationModal 
        isOpen={showTrialModal} 
        onClose={() => { setShowTrialModal(false); setPrefill(null); }} 
        prefillData={prefill}
      />
    </>
  );
};

export default FreeTrial;
