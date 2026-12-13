'use client';

import Image from 'next/image';
import { createPortal } from 'react-dom';
import { useEffect, useId, useRef, useState, type ChangeEvent, type PointerEvent } from 'react';
import { Crop, Image as ImageIcon, Loader2, Upload, X } from 'lucide-react';
import { uploadImage } from '@/services/upload-image';

type ImageSourceFieldProps = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  enableCrop?: boolean;
};

export function ImageSourceField({ label, value, onChange, enableCrop = false }: ImageSourceFieldProps) {
  const id = useId();
  const [mode, setMode] = useState<'upload' | 'url'>('upload');
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState('');
  const [cropSource, setCropSource] = useState<{ file: File; url: string } | null>(null);
  const [cropError, setCropError] = useState('');
  const [isLoadingCropUrl, setIsLoadingCropUrl] = useState(false);
  const [cropZoom, setCropZoom] = useState(1);
  const [cropPosition, setCropPosition] = useState({ x: 0.5, y: 0.5 });
  const [cropFrameSize, setCropFrameSize] = useState(320);
  const [cropImageSize, setCropImageSize] = useState({ width: 0, height: 0 });
  const cropFrameRef = useRef<HTMLDivElement>(null);
  const cropImageRef = useRef<HTMLImageElement>(null);
  const cropDragRef = useRef<{
    pointerId: number;
    clientX: number;
    clientY: number;
    cropX: number;
    cropY: number;
  } | null>(null);

  useEffect(() => {
    return () => {
      if (cropSource) URL.revokeObjectURL(cropSource.url);
    };
  }, [cropSource]);

  useEffect(() => {
    const cropFrame = cropFrameRef.current;
    if (!cropSource || !cropFrame) return;

    const observer = new ResizeObserver(() => setCropFrameSize(cropFrame.clientWidth));
    observer.observe(cropFrame);
    setCropFrameSize(cropFrame.clientWidth);
    return () => observer.disconnect();
  }, [cropSource]);

  const startImageCrop = (file: File) => {
    setCropError('');
    setCropZoom(1);
    setCropPosition({ x: 0.5, y: 0.5 });
    setCropImageSize({ width: 0, height: 0 });
    setCropSource({ file, url: URL.createObjectURL(file) });
  };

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

    if (enableCrop) {
      setError('');
      startImageCrop(file);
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

  const handleCropImageUrl = async () => {
    let imageUrl: URL;
    try {
      imageUrl = new URL(value.trim());
    } catch {
      setCropError('Enter a valid http or https image URL.');
      return;
    }
    if (!['http:', 'https:'].includes(imageUrl.protocol)) {
      setCropError('Enter a valid http or https image URL.');
      return;
    }

    setCropError('');
    setIsLoadingCropUrl(true);
    try {
      const response = await fetch(imageUrl.toString(), { mode: 'cors', credentials: 'omit' });
      if (!response.ok) throw new Error('The image URL could not be loaded.');

      const blob = await response.blob();
      if (!blob.type.startsWith('image/')) throw new Error('The URL did not return an image.');
      if (blob.size > 10 * 1024 * 1024) throw new Error('Image must be 10 MB or smaller.');

      const extension = blob.type.split('/')[1]?.replace('jpeg', 'jpg') || 'img';
      startImageCrop(new File([blob], `reward-image.${extension}`, { type: blob.type }));
    } catch (reason) {
      setCropError(
        reason instanceof Error
          ? `${reason.message} You can upload the image instead.`
          : 'Unable to load this image URL. You can upload the image instead.',
      );
    } finally {
      setIsLoadingCropUrl(false);
    }
  };

  const getCropDimensions = () => {
    const frameSize = cropFrameRef.current?.getBoundingClientRect().width || cropFrameSize;
    const scale = Math.max(
      frameSize / cropImageSize.width,
      frameSize / cropImageSize.height,
    ) * cropZoom;
    return {
      frameSize,
      scale,
      overflowX: Math.max(cropImageSize.width * scale - frameSize, 0),
      overflowY: Math.max(cropImageSize.height * scale - frameSize, 0),
    };
  };

  const handleCropPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (!cropImageSize.width || !cropImageSize.height) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    cropDragRef.current = {
      pointerId: event.pointerId,
      clientX: event.clientX,
      clientY: event.clientY,
      cropX: cropPosition.x,
      cropY: cropPosition.y,
    };
  };

  const handleCropPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const drag = cropDragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    const { overflowX, overflowY } = getCropDimensions();
    const clamp = (position: number) => Math.max(0, Math.min(1, position));

    setCropPosition({
      x: overflowX ? clamp(drag.cropX - (event.clientX - drag.clientX) / overflowX) : drag.cropX,
      y: overflowY ? clamp(drag.cropY - (event.clientY - drag.clientY) / overflowY) : drag.cropY,
    });
  };

  const handleApplyCrop = async () => {
    const image = cropImageRef.current;
    const source = cropSource;
    if (!image || !source || !image.naturalWidth || !image.naturalHeight) {
      setCropError('Wait for the image to load before cropping.');
      return;
    }

    try {
      const { frameSize, scale, overflowX, overflowY } = getCropDimensions();
      const sourceSize = frameSize / scale;
      const sourceX = (overflowX * cropPosition.x) / scale;
      const sourceY = (overflowY * cropPosition.y) / scale;
      const canvas = document.createElement('canvas');
      canvas.width = 512;
      canvas.height = 512;
      const context = canvas.getContext('2d');
      if (!context) throw new Error('Could not prepare the cropped image.');

      context.drawImage(
        image,
        sourceX,
        sourceY,
        sourceSize,
        sourceSize,
        0,
        0,
        canvas.width,
        canvas.height,
      );

      const outputType = ['image/png', 'image/webp'].includes(source.file.type)
        ? source.file.type
        : 'image/jpeg';
      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(
          (result) => result ? resolve(result) : reject(new Error('Could not export the cropped image.')),
          outputType,
          0.92,
        );
      });
      const extension = blob.type === 'image/png' ? 'png' : blob.type === 'image/webp' ? 'webp' : 'jpg';
      const baseName = source.file.name.replace(/\.[^.]+$/, '') || 'reward-image';
      const croppedFile = new File([blob], `${baseName}-cropped.${extension}`, { type: blob.type });

      setIsUploading(true);
      onChange(await uploadImage(croppedFile));
      setCropSource(null);
      setCropError('');
    } catch (reason) {
      setCropError(reason instanceof Error ? reason.message : 'Unable to crop or upload this image.');
    } finally {
      setIsUploading(false);
    }
  };

  const cropScale = cropImageSize.width && cropImageSize.height
    ? Math.max(cropFrameSize / cropImageSize.width, cropFrameSize / cropImageSize.height) * cropZoom
    : 1;
  const cropImageWidth = cropImageSize.width ? cropImageSize.width * cropScale : cropFrameSize;
  const cropImageHeight = cropImageSize.height ? cropImageSize.height * cropScale : cropFrameSize;
  const cropLeft = -(cropImageWidth - cropFrameSize) * cropPosition.x;
  const cropTop = -(cropImageHeight - cropFrameSize) * cropPosition.y;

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
          {enableCrop && (
            <p className="text-[11px] text-stone-400">The crop editor opens before the image is uploaded.</p>
          )}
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
          onChange={(event) => {
            setCropError('');
            onChange(event.target.value);
          }}
          placeholder="https://example.com/image.jpg"
          className="w-full rounded-xl border border-stone-200 bg-white px-3 py-2.5 text-sm font-semibold text-stone-800 focus:border-orange-400 focus:outline-none"
        />
        {enableCrop && value.trim() && (
          <button
            type="button"
            onClick={() => void handleCropImageUrl()}
            disabled={isLoadingCropUrl || isUploading}
            className="mt-2 inline-flex items-center gap-1.5 text-xs font-bold text-orange-700 disabled:opacity-50"
          >
            {isLoadingCropUrl ? <Loader2 size={14} className="animate-spin" /> : <Crop size={14} />}
            {isLoadingCropUrl ? 'Loading image…' : 'Crop image from URL'}
          </button>
        )}
        {cropError && !cropSource && <p role="alert" className="mt-1 text-xs text-red-600">{cropError}</p>}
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
              setCropError('');
            }}
            className="shrink-0 font-bold text-stone-500 hover:text-stone-900"
          >
            Remove
          </button>
        </div>
      )}

      {error && <p role="alert" className="text-xs font-semibold text-red-600">{error}</p>}

      {cropSource && createPortal(
        <div
          className="fixed inset-0 z-300 flex items-center justify-center bg-stone-900/70 p-4 backdrop-blur-sm"
          onClick={(event) => event.stopPropagation()}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby={`${id}-crop-title`}
            className="w-full max-w-lg rounded-3xl bg-white p-6 shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mb-5 flex items-start justify-between gap-4">
              <div>
                <h3 id={`${id}-crop-title`} className="text-lg font-black text-stone-900">Crop image</h3>
                <p className="mt-1 text-xs text-stone-500">Drag to position the image, then adjust the zoom.</p>
              </div>
              <button
                type="button"
                disabled={isUploading}
                onClick={() => {
                  setCropSource(null);
                  setCropError('');
                }}
                aria-label="Close image cropper"
                className="rounded-lg p-2 text-stone-500 hover:bg-stone-100 hover:text-stone-900 disabled:opacity-50"
              >
                <X size={20} />
              </button>
            </div>

            <div
              ref={cropFrameRef}
              className="relative mx-auto aspect-square w-[min(80vw,360px)] touch-none cursor-grab overflow-hidden rounded-xl bg-stone-900 active:cursor-grabbing"
              onPointerDown={handleCropPointerDown}
              onPointerMove={handleCropPointerMove}
              onPointerUp={() => { cropDragRef.current = null; }}
              onPointerCancel={() => { cropDragRef.current = null; }}
              onLostPointerCapture={() => { cropDragRef.current = null; }}
            >
              <Image
                ref={cropImageRef}
                src={cropSource.url}
                alt="Image crop preview"
                width={Math.max(1, Math.ceil(cropImageWidth))}
                height={Math.max(1, Math.ceil(cropImageHeight))}
                unoptimized
                draggable={false}
                onLoad={(event) => {
                  setCropImageSize({
                    width: event.currentTarget.naturalWidth,
                    height: event.currentTarget.naturalHeight,
                  });
                }}
                onError={() => setCropError('This image could not be opened for cropping.')}
                style={{
                  position: 'absolute',
                  left: `${cropLeft}px`,
                  top: `${cropTop}px`,
                  width: `${cropImageWidth}px`,
                  height: `${cropImageHeight}px`,
                  maxWidth: 'none',
                  opacity: cropImageSize.width ? 1 : 0,
                }}
                className="pointer-events-none select-none"
              />
              {cropImageSize.width > 0 && (
                <div className="pointer-events-none absolute inset-0 grid grid-cols-3 grid-rows-3">
                  {Array.from({ length: 9 }, (_, index) => (
                    <div
                      key={index}
                      className={`${index % 3 < 2 ? 'border-r' : ''} ${index < 6 ? 'border-b' : ''} border-white/50`}
                    />
                  ))}
                </div>
              )}
            </div>

            <div className="mt-5">
              <div className="mb-2 flex items-center justify-between text-xs font-semibold text-stone-600">
                <label htmlFor={`${id}-crop-zoom`}>Zoom</label>
                <span>{cropZoom.toFixed(1)}×</span>
              </div>
              <input
                id={`${id}-crop-zoom`}
                type="range"
                min="1"
                max="3"
                step="0.05"
                value={cropZoom}
                onChange={(event) => setCropZoom(Number(event.target.value))}
                className="w-full accent-orange-500"
              />
            </div>

            {cropError && <p role="alert" className="mt-3 text-xs text-red-600">{cropError}</p>}
            <div className="mt-6 flex justify-end gap-3 border-t border-stone-100 pt-5">
              <button
                type="button"
                disabled={isUploading}
                onClick={() => {
                  setCropSource(null);
                  setCropError('');
                }}
                className="rounded-xl px-5 py-3 text-sm font-bold text-stone-600 hover:bg-stone-100 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleApplyCrop()}
                disabled={!cropImageSize.width || isUploading}
                className="inline-flex items-center gap-2 rounded-xl bg-stone-900 px-6 py-3 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isUploading && <Loader2 size={15} className="animate-spin" />}
                {isUploading ? 'Uploading…' : 'Use cropped image'}
              </button>
            </div>
          </div>
        </div>,
        document.body,
      )}
    </div>
  );
}
