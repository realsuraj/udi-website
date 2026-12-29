import React, { useEffect, useRef, useState } from 'react';
import { Camera, Check, Clipboard, Download, X } from 'lucide-react';
import './dashboard-screenshots.css';

function prepareDashboard(dashboard, scope) {
  const frame = document.createElement('div');
  frame.className = 'analysis-dashboard dashboard-capture';
  frame.style.setProperty('--dashboard-capture-width', `${dashboard.clientWidth}px`);
  const heading = document.createElement('h2');
  heading.textContent = 'Pick & Mix Dashboard';
  const caption = document.createElement('div');
  caption.className = 'dashboard-capture-caption';
  caption.textContent = scope;
  const metrics = dashboard.querySelector('.dashboard-kpis').cloneNode(true);
  const widgets = dashboard.querySelector('.dashboard-widgets');
  const copy = widgets.cloneNode(true);
  frame.append(heading, caption, metrics, copy);

  // Keep the selected values visible in the PNG without native form controls.
  const controls = widgets.querySelectorAll('select, input');
  copy.querySelectorAll('select, input').forEach((control, index) => {
    const original = controls[index];
    const text = document.createElement('span');
    text.className = 'dashboard-capture-selection';
    text.textContent = original.tagName === 'SELECT'
      ? original.selectedOptions[0]?.textContent : original.checked ? '☑' : '☐';
    control.replaceWith(text);
  });
  copy.querySelectorAll('.dashboard-product-hover-values, .dashboard-stock-pagination button').forEach(node => node.remove());
  return frame;
}

async function captureDashboard(frame) {
  const { toBlob } = await import('html-to-image');
  await document.fonts.ready;
  document.body.append(frame);
  try {
    // Preserve the dashboard's live grid while exposing each widget's full contents.
    const scrollable = frame.querySelectorAll('.dashboard-trend-scroll, .dashboard-table-wrap, .dashboard-heatmap-scroll, .dashboard-timeline');
    scrollable.forEach(node => {
      node.style.width = `${node.scrollWidth}px`;
      node.style.maxWidth = 'none';
    });
    const width = frame.offsetWidth;
    const height = frame.offsetHeight;
    const pixelRatio = Math.min(1.5, 16384 / width, 16384 / height, Math.sqrt(24_000_000 / (width * height)));
    const blob = await toBlob(frame, {
      width, height, pixelRatio, skipFonts: true,
      style: { position: 'static', left: 'auto', top: 'auto' },
    });
    if (!blob) throw new Error('Could not create the dashboard image.');
    return blob;
  } finally {
    frame.remove();
  }
}

export default function DashboardScreenshots({ dashboard, disabled, period, store, promoter }) {
  const dialog = useRef(null);
  const [image, setImage] = useState('');
  const [error, setError] = useState('');
  const [imageBlob, setImageBlob] = useState(null);
  const [copied, setCopied] = useState(false);
  useEffect(() => () => { if (image) URL.revokeObjectURL(image); }, [image]);

  async function open() {
    setError('');
    setImage('');
    setImageBlob(null);
    setCopied(false);
    dialog.current.showModal();
    try {
      if (dashboard.current.querySelector('[data-stock-loading]')) {
        setError('Wait for stock data to load, then try again.');
        return;
      }
      const frame = prepareDashboard(dashboard.current, [period, store, promoter].join(' · '));
      const blob = await captureDashboard(frame);
      if (dialog.current?.open) {
        setImageBlob(blob);
        setImage(URL.createObjectURL(blob));
      }
    } catch {
      setError('Could not capture the dashboard. Please try again.');
    }
  }

  async function copyImage() {
    try {
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': imageBlob })]);
      setError('');
      setCopied(true);
    } catch {
      setCopied(false);
      setError('Could not copy the image. Allow clipboard access and try again.');
    }
  }

  return <>
    <button className="blue dashboard-screenshot-button" type="button" aria-label="Capture full dashboard screenshot" title="Capture full dashboard screenshot" disabled={disabled} onClick={open}>
      <Camera size={18} aria-hidden="true" />
    </button>
    <dialog className="dialog dashboard-screenshot-dialog" ref={dialog} aria-labelledby="screenshots-title"
      onClose={() => setImage('')}>
      <header>
        <h2 id="screenshots-title">Dashboard screenshot</h2>
        <button type="button" aria-label="Close" onClick={() => dialog.current.close()}><X size={18} /></button>
      </header>
      <div className="dashboard-screenshot-body">
        {error ? <p className="error" role="alert">{error}</p>
          : image ? <img src={image} alt="Full Pick & Mix dashboard with all widgets" />
          : <p role="status">Capturing the full dashboard…</p>}
      </div>
      {image && <footer>
        <button className="blue dashboard-screenshot-download" type="button" onClick={copyImage}>
          {copied ? <Check size={16} aria-hidden="true" /> : <Clipboard size={16} aria-hidden="true" />}
          {copied ? 'Copied image' : 'Copy image'}
        </button>
        <a className="blue dashboard-screenshot-download" href={image} download="pick-and-mix-dashboard.png">
          <Download size={16} aria-hidden="true" /> Download image
        </a>
      </footer>}
    </dialog>
  </>;
}
