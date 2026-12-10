'use client';

import { useId, useState, type ChangeEvent } from 'react';
import { Image as ImageIcon, Loader2, Upload } from 'lucide-react';
import { uploadImage } from '@/services/upload-image';

type ImageSourceFieldProps = {
  label: string;
  value: string;
  onChange: (value: string) => void;
};

export function ImageSourceField({ label, value, onChange }: ImageSourceFieldProps) {
  const id = useId();
  const [mode, setMode] = useState<'upload' | 'url'>('upload');
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState('');

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setError('Choose an image file.');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setError('Image must be 10 MB or smaller.');
      return;
    }

    setError('');
    setIsUploading(true);
    try {
      onChange(await uploadImage(file));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Image upload failed.');
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <div className="space-y-2">
      <span className="block text-[10px] font-black uppercase tracking-wider text-stone-500">{label}</span>
      <div role="tablist" aria-label={`${label} source`} className="flex gap-1 rounded-xl bg-stone-100 p-1">
        <button
          type="button"
          role="tab"
          id={`${id}-upload-tab`}
          aria-selected={mode === 'upload'}
          aria-controls={`${id}-upload-panel`}
          onClick={() => setMode('upload')}
          className={`flex-1 rounded-lg px-3 py-2 text-xs font-bold ${
            mode === 'upload' ? 'bg-white text-stone-900 shadow-sm' : 'text-stone-500'
          }`}
        >
          Upload image
        </button>
        <button
          type="button"
          role="tab"
          id={`${id}-url-tab`}
          aria-selected={mode === 'url'}
          aria-controls={`${id}-url-panel`}
          onClick={() => setMode('url')}
          className={`flex-1 rounded-lg px-3 py-2 text-xs font-bold ${
            mode === 'url' ? 'bg-white text-stone-900 shadow-sm' : 'text-stone-500'
          }`}
        >
          Image URL
        </button>
      </div>

      <div
        id={`${id}-upload-panel`}
        role="tabpanel"
        aria-labelledby={`${id}-upload-tab`}
        hidden={mode !== 'upload'}
        className="space-y-2"
      >
          <label
            htmlFor={`${id}-file`}
            className={`flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-stone-300 bg-white px-4 py-4 text-sm font-bold text-stone-600 hover:border-orange-300 hover:text-orange-700 ${
              isUploading ? 'pointer-events-none opacity-60' : ''
            }`}
          >
            {isUploading ? <Loader2 size={16} className="animate-spin" /> : <Upload size={16} />}
            {isUploading ? 'Uploading image…' : 'Choose an image'}
          </label>
          <input
            id={`${id}-file`}
            type="file"
            accept="image/*"
            disabled={isUploading}
            onChange={handleFileChange}
            className="sr-only"
          />
          <p className="text-[11px] text-stone-400">Image files up to 10 MB.</p>
      </div>
      <div
        id={`${id}-url-panel`}
        role="tabpanel"
        aria-labelledby={`${id}-url-tab`}
        hidden={mode !== 'url'}
      >
        <input
          type="url"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder="https://example.com/image.jpg"
          className="w-full rounded-xl border border-stone-200 bg-white px-3 py-2.5 text-sm font-semibold text-stone-800 focus:border-orange-400 focus:outline-none"
        />
      </div>

      {value && (
        <div className="flex items-center justify-between gap-3 rounded-lg bg-stone-50 px-3 py-2 text-xs">
          <a
            href={value}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-w-0 items-center gap-1.5 truncate font-semibold text-orange-700 hover:underline"
          >
            <ImageIcon size={13} className="shrink-0" />
            View current image
          </a>
          <button
            type="button"
            onClick={() => {
              onChange('');
              setError('');
            }}
            className="shrink-0 font-bold text-stone-500 hover:text-stone-900"
          >
            Remove
          </button>
        </div>
      )}

      {error && <p role="alert" className="text-xs font-semibold text-red-600">{error}</p>}
    </div>
  );
}
