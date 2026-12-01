import { useEffect, useRef, useState } from 'react';
import { Camera, Check, Loader2, RotateCcw, VideoOff } from 'lucide-react';
import { Button, Modal } from './ui';

// Explains why the camera could not open, in plain words.
function cameraError(err) {
  const name = err && err.name;
  if (name === 'NotAllowedError' || name === 'SecurityError') return 'Camera permission was blocked. Click the camera icon in the address bar to allow it, or choose a photo instead.';
  if (name === 'NotFoundError' || name === 'OverconstrainedError') return 'No camera was found on this device. Choose a photo instead.';
  if (name === 'NotReadableError') return 'The camera is being used by another app. Close that app and try again.';
  return 'The camera could not be opened. Choose a photo instead.';
}

/**
 * Takes a photo with the device camera and returns it as a JPEG File.
 * facing: 'user' (front camera, for selfies) or 'environment' (back camera).
 */
export default function CameraCapture({ open, onClose, onCapture, facing = 'user', title = 'Take a selfie' }) {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const blobRef = useRef(null);
  const [state, setState] = useState('starting'); // starting | live | shot | error
  const [error, setError] = useState('');
  const [shotUrl, setShotUrl] = useState(null);

  // Open the camera while the pop-up is open, and always switch it off afterwards.
  useEffect(() => {
    if (!open) return undefined;
    let cancelled = false;
    setState('starting');
    setError('');
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setState('error');
      setError('This browser cannot open the camera. Choose a photo instead.');
      return undefined;
    }
    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: facing, width: { ideal: 1280 }, height: { ideal: 960 } }, audio: false })
      .then((stream) => {
        if (cancelled) { stream.getTracks().forEach((t) => t.stop()); return; }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
        setState('live');
      })
      .catch((err) => { if (!cancelled) { setState('error'); setError(cameraError(err)); } });
    return () => {
      cancelled = true;
      if (streamRef.current) streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    };
  }, [open, facing]);

  // Free the preview image when it is replaced or the pop-up closes.
  useEffect(() => () => { if (shotUrl) URL.revokeObjectURL(shotUrl); }, [shotUrl]);
  useEffect(() => { if (!open) { setShotUrl(null); blobRef.current = null; } }, [open]);

  function capture() {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext('2d').drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob((blob) => {
      if (!blob) return;
      blobRef.current = blob;
      setShotUrl(URL.createObjectURL(blob));
      setState('shot');
    }, 'image/jpeg', 0.9);
  }

  function retake() {
    setShotUrl(null);
    blobRef.current = null;
    setState('live');
  }

  function accept() {
    if (!blobRef.current) return;
    const file = new File([blobRef.current], (facing === 'user' ? 'selfie-' : 'photo-') + Date.now() + '.jpg', { type: 'image/jpeg' });
    onCapture(file);
    onClose();
  }

  const mirrored = facing === 'user';
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      footer={
        state === 'shot' ? (
          <>
            <Button variant="secondary" icon={RotateCcw} onClick={retake}>Retake</Button>
            <Button icon={Check} onClick={accept}>Use this photo</Button>
          </>
        ) : state === 'error' ? (
          <Button variant="secondary" onClick={onClose}>Close</Button>
        ) : (
          <>
            <Button variant="secondary" onClick={onClose}>Cancel</Button>
            <Button icon={Camera} onClick={capture} disabled={state !== 'live'}>Capture</Button>
          </>
        )
      }
    >
      <div className="relative aspect-[4/3] overflow-hidden rounded-2xl bg-black">
        {/* The video stays mounted so retaking is instant. */}
        <video ref={videoRef} playsInline muted autoPlay className={'size-full object-cover ' + (mirrored ? '-scale-x-100 ' : '') + (state === 'live' ? '' : 'invisible')} />
        {state === 'shot' && shotUrl && <img src={shotUrl} alt="The photo you just took" className="absolute inset-0 size-full object-cover" />}
        {state === 'starting' && (
          <div className="absolute inset-0 grid place-items-center text-sm text-white/80"><span className="inline-flex items-center gap-2"><Loader2 className="size-4 animate-spin" /> Opening the camera…</span></div>
        )}
        {state === 'error' && (
          <div role="alert" className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center text-sm text-white/85">
            <VideoOff className="size-8 text-white/60" />
            {error}
          </div>
        )}
        {state === 'live' && mirrored && (
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 grid place-items-center">
            <div className="h-[72%] aspect-[3/4] rounded-[50%] border-2 border-dashed border-white/60" />
          </div>
        )}
      </div>
      <p className="mt-3 text-sm text-ink-soft">
        {state === 'shot' ? 'Is your face clear and well lit? If not, retake it.' : mirrored ? 'Fit your face inside the oval, in good light, and look at the camera.' : 'Hold the card flat so all four corners are visible.'}
      </p>
    </Modal>
  );
}
