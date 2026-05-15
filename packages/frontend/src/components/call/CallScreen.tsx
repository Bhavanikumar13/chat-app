import React, { useEffect, useRef, useState } from 'react';
import { useCallStore } from '../../store/callStore';
import { toggleAudio, toggleVideo, endCall } from '../../services/webrtc.service';

function formatDuration(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60)
    .toString()
    .padStart(2, '0');
  const s = (seconds % 60).toString().padStart(2, '0');
  return h > 0 ? `${h}:${m}:${s}` : `${m}:${s}`;
}

const CallScreen: React.FC = () => {
  const { activeCall, localStream, remoteStream, isAudioMuted, isVideoOff } = useCallStore();
  const [elapsed, setElapsed] = useState(0);
  const remoteVideoRef = useRef<HTMLVideoElement>(null);
  const localVideoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const timer = setInterval(() => setElapsed((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (remoteVideoRef.current && remoteStream) {
      remoteVideoRef.current.srcObject = remoteStream;
    }
  }, [remoteStream]);

  useEffect(() => {
    if (localVideoRef.current && localStream) {
      localVideoRef.current.srcObject = localStream;
    }
  }, [localStream]);

  if (!activeCall) return null;

  const isVideo = activeCall.type === 'video';

  return (
    <div
      className="fixed inset-0 z-50 bg-gray-900 flex flex-col"
      role="dialog"
      aria-modal="true"
      aria-label={`${isVideo ? 'Video' : 'Audio'} call with ${activeCall.callerName || 'Unknown'}`}
    >
      {/* Remote video / audio avatar */}
      <div className="flex-1 relative flex items-center justify-center">
        {isVideo ? (
          <video
            ref={remoteVideoRef}
            autoPlay
            playsInline
            className="w-full h-full object-cover"
            aria-label="Remote video"
          />
        ) : (
          <div className="flex flex-col items-center gap-4">
            <div className="h-32 w-32 rounded-full bg-indigo-100 dark:bg-indigo-900/30 flex items-center justify-center text-indigo-600 dark:text-indigo-400 text-5xl font-semibold">
              {(activeCall.callerName || '?').charAt(0).toUpperCase()}
            </div>
            <h2 className="text-2xl font-semibold text-white">
              {activeCall.callerName || 'Unknown'}
            </h2>
          </div>
        )}

        {/* Duration */}
        <div className="absolute top-4 left-1/2 -translate-x-1/2">
          <span className="text-white text-sm bg-black/40 px-3 py-1 rounded-full">
            {formatDuration(elapsed)}
          </span>
        </div>

        {/* Local video (picture-in-picture) */}
        {isVideo && (
          <div className="absolute bottom-4 right-4 w-32 h-48 rounded-xl overflow-hidden border-2 border-white/30 shadow-lg">
            <video
              ref={localVideoRef}
              autoPlay
              playsInline
              muted
              className="w-full h-full object-cover"
              aria-label="Local video"
            />
          </div>
        )}
      </div>

      {/* Controls */}
      <div className="flex items-center justify-center gap-6 py-8 bg-black/30">
        {/* Mute */}
        <button
          type="button"
          onClick={toggleAudio}
          className={`h-14 w-14 flex items-center justify-center rounded-full transition-colors ${
            isAudioMuted
              ? 'bg-red-500 hover:bg-red-600'
              : 'bg-white/20 hover:bg-white/30'
          } text-white`}
          aria-label={isAudioMuted ? 'Unmute microphone' : 'Mute microphone'}
          aria-pressed={isAudioMuted}
        >
          {isAudioMuted ? (
            <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2" />
            </svg>
          ) : (
            <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" />
            </svg>
          )}
        </button>

        {/* End call */}
        <button
          type="button"
          onClick={endCall}
          className="h-16 w-16 flex items-center justify-center rounded-full bg-red-500 hover:bg-red-600 text-white text-2xl transition-colors"
          aria-label="End call"
        >
          📵
        </button>

        {/* Camera toggle (video only) */}
        {isVideo && (
          <button
            type="button"
            onClick={toggleVideo}
            className={`h-14 w-14 flex items-center justify-center rounded-full transition-colors ${
              isVideoOff
                ? 'bg-red-500 hover:bg-red-600'
                : 'bg-white/20 hover:bg-white/30'
            } text-white`}
            aria-label={isVideoOff ? 'Turn camera on' : 'Turn camera off'}
            aria-pressed={isVideoOff}
          >
            <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 10l4.553-2.069A1 1 0 0121 8.82v6.36a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
            </svg>
          </button>
        )}
      </div>
    </div>
  );
};

export default CallScreen;
