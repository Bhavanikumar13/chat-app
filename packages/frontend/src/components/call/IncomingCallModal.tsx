import React from 'react';
import { useCallStore } from '../../store/callStore';
import { handleOffer } from '../../services/webrtc.service';
import { callSocket } from '../../services/socket.service';

const IncomingCallModal: React.FC = () => {
  const { incomingCall, setActiveCall, setIncomingCall } = useCallStore();

  if (!incomingCall) return null;

  const handleAccept = async () => {
    setActiveCall({ ...incomingCall, status: 'active' });
    setIncomingCall(null);
    callSocket.emit('call:accept', { callId: incomingCall.callId });
  };

  const handleDecline = () => {
    callSocket.emit('call:decline', { callId: incomingCall.callId });
    setIncomingCall(null);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-4 bg-black/50"
      role="dialog"
      aria-modal="true"
      aria-label="Incoming call"
    >
      <div className="w-full max-w-sm bg-white dark:bg-gray-800 rounded-2xl shadow-2xl p-6 text-center">
        {/* Avatar */}
        <div className="mx-auto mb-4 relative">
          {incomingCall.callerAvatar ? (
            <img
              src={incomingCall.callerAvatar}
              alt={incomingCall.callerName || 'Caller'}
              className="h-20 w-20 rounded-full object-cover mx-auto"
            />
          ) : (
            <div className="h-20 w-20 rounded-full bg-indigo-100 dark:bg-indigo-900/30 flex items-center justify-center text-indigo-600 dark:text-indigo-400 text-3xl font-semibold mx-auto">
              {(incomingCall.callerName || '?').charAt(0).toUpperCase()}
            </div>
          )}
          {/* Pulse ring */}
          <span className="absolute inset-0 rounded-full animate-ping bg-indigo-400 opacity-20" />
        </div>

        <h2 className="text-xl font-semibold text-gray-900 dark:text-white mb-1">
          {incomingCall.callerName || 'Unknown'}
        </h2>
        <p className="text-sm text-gray-500 dark:text-gray-400 mb-6">
          Incoming {incomingCall.type === 'video' ? 'Video' : 'Voice'} Call
        </p>

        <div className="flex items-center justify-center gap-8">
          {/* Decline */}
          <button
            type="button"
            onClick={handleDecline}
            className="flex flex-col items-center gap-1"
            aria-label="Decline call"
          >
            <span className="h-14 w-14 flex items-center justify-center rounded-full bg-red-500 hover:bg-red-600 text-white text-2xl transition-colors">
              📵
            </span>
            <span className="text-xs text-gray-500 dark:text-gray-400">Decline</span>
          </button>

          {/* Accept */}
          <button
            type="button"
            onClick={handleAccept}
            className="flex flex-col items-center gap-1"
            aria-label="Accept call"
          >
            <span className="h-14 w-14 flex items-center justify-center rounded-full bg-green-500 hover:bg-green-600 text-white text-2xl transition-colors">
              📞
            </span>
            <span className="text-xs text-gray-500 dark:text-gray-400">Accept</span>
          </button>
        </div>
      </div>
    </div>
  );
};

export default IncomingCallModal;
