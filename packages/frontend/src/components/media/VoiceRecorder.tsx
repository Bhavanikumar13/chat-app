import React, { useState, useEffect, useRef } from 'react';

interface VoiceRecorderProps {
  onSend: (blob: Blob) => void;
  onCancel: () => void;
}

const MAX_DURATION_SECONDS = 300; // 5 minutes

function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60)
    .toString()
    .padStart(2, '0');
  const s = (seconds % 60).toString().padStart(2, '0');
  return `${m}:${s}`;
}

const VoiceRecorder: React.FC<VoiceRecorderProps> = ({ onSend, onCancel }) => {
  const [elapsed, setElapsed] = useState(0);
  const [isRecording, setIsRecording] = useState(false);
  const [error, setError] = useState('');
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const stopRecording = (send: boolean) => {
    if (timerRef.current) clearInterval(timerRef.current);
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      if (send) {
        mediaRecorderRef.current.stop();
      } else {
        mediaRecorderRef.current.stream.getTracks().forEach((t) => t.stop());
        mediaRecorderRef.current = null;
        onCancel();
      }
    }
  };

  useEffect(() => {
    let stream: MediaStream;

    const startRecording = async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        const recorder = new MediaRecorder(stream);
        mediaRecorderRef.current = recorder;
        chunksRef.current = [];

        recorder.ondataavailable = (e) => {
          if (e.data.size > 0) chunksRef.current.push(e.data);
        };

        recorder.onstop = () => {
          stream.getTracks().forEach((t) => t.stop());
          const blob = new Blob(chunksRef.current, { type: 'audio/webm' });
          onSend(blob);
        };

        recorder.start();
        setIsRecording(true);

        timerRef.current = setInterval(() => {
          setElapsed((prev) => {
            if (prev + 1 >= MAX_DURATION_SECONDS) {
              recorder.stop();
              if (timerRef.current) clearInterval(timerRef.current);
              return MAX_DURATION_SECONDS;
            }
            return prev + 1;
          });
        }, 1000);
      } catch {
        setError('Microphone access denied');
      }
    };

    startRecording();

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stream.getTracks().forEach((t) => t.stop());
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (error) {
    return (
      <div className="flex items-center gap-2 px-3 py-2 bg-red-50 dark:bg-red-900/20 rounded-lg">
        <span className="text-sm text-red-600 dark:text-red-400">{error}</span>
        <button
          type="button"
          onClick={onCancel}
          className="text-sm text-gray-500 hover:text-gray-700 dark:hover:text-gray-300"
        >
          Cancel
        </button>
      </div>
    );
  }

  return (
    <div
      className="flex items-center gap-3 px-3 py-2 bg-red-50 dark:bg-red-900/20 rounded-lg"
      role="status"
      aria-label={`Recording: ${formatTime(elapsed)}`}
    >
      {/* Recording indicator */}
      <span className="flex h-3 w-3">
        <span className="animate-ping absolute inline-flex h-3 w-3 rounded-full bg-red-400 opacity-75" />
        <span className="relative inline-flex rounded-full h-3 w-3 bg-red-500" />
      </span>

      <span className="text-sm font-mono text-red-600 dark:text-red-400 min-w-[3rem]">
        {formatTime(elapsed)}
      </span>

      {elapsed >= MAX_DURATION_SECONDS && (
        <span className="text-xs text-red-500">Max length reached</span>
      )}

      <div className="flex items-center gap-2 ml-auto">
        <button
          type="button"
          onClick={() => stopRecording(false)}
          className="px-3 py-1 text-sm text-gray-600 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200 rounded-lg border border-gray-300 dark:border-gray-600 transition-colors"
          aria-label="Cancel recording"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={() => stopRecording(true)}
          disabled={!isRecording}
          className="px-3 py-1 text-sm bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg transition-colors disabled:opacity-50"
          aria-label="Send voice message"
        >
          Send
        </button>
      </div>
    </div>
  );
};

export default VoiceRecorder;
