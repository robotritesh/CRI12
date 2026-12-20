import React from 'react';
import ContactsManager from '../components/ContactsManager';

const FollowUp = () => {
  return <ContactsManager title="Follow Up" filterStatus={['FOLLOW UP', 'FOLLOW UP EXPIRED']} showAddButton={false} />;
};

export default FollowUp;
