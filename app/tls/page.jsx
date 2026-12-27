"use client";
import React , { useState, useMemo } from 'react';
import { generateBatch, incrementBillNo } from '../tls/pdf';
import '../tls/styles.css'
import Navbar from '../_components/Navbar';
const createRow = (id) => ({
  id,
  shipmentNumber: '',
  consignment1: '',
  consignment2: '',
  date: ''
});
const STEP = { badge: '01', title: 'Invoice settings', subtitle: 'Shared across every generated PDF' };

function getCurrentDate() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function Icon({ name, size = 18 }) {
  const common = { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round' };
  const shapes = {
    file: <><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h8"/></>,
    layers: <><rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8 8h8M8 12h8M8 16h5"/></>,
    plus: <path d="M12 5v14M5 12h14"/>,
    trash: <><path d="M4 7h16M10 11v6M14 11v6M6 7l1 14h10l1-14M9 7V4h6v3"/></>,
    download: <><path d="M12 3v12m0 0 5-5m-5 5-5-5M4 17v3h16v-3"/></>,
    calendar: <><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4M17 3v4M3 10h18"/></>,
    check: <path d="m5 12 4 4L19 6"/>,
  };
  return <svg {...common} aria-hidden="true">{shapes[name]}</svg>;
}

export default function App() {
  const [invoiceType, setInvoiceType] = useState("standard");
  const [config, setConfig] = useState({ start: '2627TLS', billDate: getCurrentDate(), amount: '18443.00' });
  const [rows, setRows] = useState([createRow(1)]);
  const [nextId, setNextId] = useState(4);
  const [countInput, setCountInput] = useState('1');
  const [busy, setBusy] = useState(false);
  const [signatureFile, setSignatureFile] = useState(null);
  const [signaturePreview, setSignaturePreview] = useState('');
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const billNos = useMemo(() => rows.map((_, i) => { try { return incrementBillNo(config.start, i); } catch { return 'Invalid bill no.'; } }), [config.start, rows]);

  function updateConfig(key, value) { setConfig(previous => ({ ...previous, [key]: value })); setError(''); setSuccess(''); }
  function updateRow(id, key, value) { setRows(previous => previous.map(row => row.id === id ? { ...row, [key]: value } : row)); setError(''); setSuccess(''); }
  function setCount(value) {
    setCountInput(value);
    const n = Number(value);
    if (!Number.isInteger(n) || n < 1 || n > 200) return;
    if (n < rows.length) setRows(previous => previous.slice(0, n));
    else if (n > rows.length) {
      setRows(previous => [...previous, ...Array.from({length:n - previous.length}, (_, k) => createRow(nextId + k))]);
      setNextId(previous => previous + n - rows.length);
    }
    setError(''); setSuccess('');
  }
  function addRow() { if (rows.length < 200) setCount(String(rows.length + 1)); }
  function removeRow(id) {
    if (rows.length === 1) return;
    setRows(previous => previous.filter(row => row.id !== id));
    setCountInput(String(rows.length - 1));
    setSuccess('');
  }
  function uploadSignature(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!['image/png', 'image/jpeg'].includes(file.type) || file.size > 5 * 1024 * 1024) {
      setError('Upload a PNG or JPG signature image smaller than 5 MB.');
      event.target.value = '';
      return;
    }
    setSignatureFile(file);
    setSignaturePreview(previous => {
      if (previous) URL.revokeObjectURL(previous);
      return URL.createObjectURL(file);
    });
    setError(''); setSuccess('');
  }
  function clearSignature() {
    setSignatureFile(null);
    setSignaturePreview(previous => { if (previous) URL.revokeObjectURL(previous); return ''; });
    setError(''); setSuccess('');
  }
  async function download(event) {
    event.preventDefault();
    setError(''); setSuccess(''); setBusy(true); setProgress(0);
    try {
      if (Number(countInput) !== rows.length) throw new Error('Enter an invoice count between 1 and 200.');
     await generateBatch(
  config,
  rows,
  signatureFile,
  setProgress,
  { invoiceType }
);
      setSuccess(`Done! Downloaded a ZIP containing ${rows.length} PDF invoice${rows.length === 1 ? '' : 's'}, each named after its bill number.`);
    } catch (e) { setError(e?.message || 'Unable to generate PDFs. Please check the form.'); }
    finally { setBusy(false); }
  }
  return <div className="app-shell">
    <Navbar/>
    <aside className="sidebar mt-16">
      <div className="brand"><div className="brand-mark"><Icon name="layers" size={22}/></div><div><strong>TLS<span className="brand-dot">.</span></strong><small>DOCUMENT STUDIO</small></div></div>
      <div className="side-nav-label">WORKSPACE</div>
      <div className="side-nav active"><Icon name="file"/> Invoice generator</div>
      <div className="side-help"><div className="side-help-pill">BATCH WORKFLOW</div><h3>One click.<br/>Every invoice.</h3><p>Keep your original invoice style. Create individual PDF files together in a ZIP.</p><div className="help-graphic"><span>PDF</span><span>PDF</span><span>PDF</span></div></div>
      <div className="side-footer">Target Logistic Service<br/><span>Internal invoice utility</span></div>
    </aside>
    <main className="main">
      <header className="topbar"><div className="breadcrumb">Workspace <span>/</span> Invoice generator</div><div className="top-status"><span className="status-dot"/> Ready to generate</div></header>
      <div className="content">
        <div className="eyebrow">BATCH PDF GENERATOR <span className="eyebrow-line"/></div>
        <div className="headline"><div><h1>Generate invoices<span>.</span></h1><p>Create multiple tax invoices using your reference PDF layout. Customize each consignment, then download everything in one go.</p></div><div className="headline-stat"><strong>{rows.length.toString().padStart(2,'0')}</strong><span>INVOICES IN BATCH</span></div></div>
        <form onSubmit={download} noValidate>
          <section className="panel p-6 mb-5">
  <div className="section-heading">
    <div className="step">00</div>

    <div>
      <h2>Invoice Type</h2>
      <p>Select the type of invoice to generate</p>
    </div>
  </div>

  <div className="p-6 flex flex-col gap-5">
    <div className="flex flex-wrap gap-6">
      <label className="flex items-center gap-2 cursor-pointer">
        <input
          type="radio"
          name="invoiceType"
          value="standard"
          checked={invoiceType === "standard"}
          onChange={() => setInvoiceType("standard")}
        />
        Standard Invoice
      </label>

      <label className="flex items-center gap-2 cursor-pointer">
        <input
          type="radio"
          name="invoiceType"
          value="shipment"
          checked={invoiceType === "shipment"}
          onChange={() => setInvoiceType("shipment")}
        />
        Shipment Invoice
      </label>
    </div>
  </div>
</section>
          <section className="panel"><div className="section-heading"><div className="step">{STEP.badge}</div><div><h2>{STEP.title}</h2><p>{STEP.subtitle}</p></div><span className="section-tag">APPLIES TO ALL</span></div>
          <div className="settings-grid">
            <label className="field"><span>Starting bill number</span><div className="input-wrap"><input value={config.start} onChange={e=>updateConfig('start',e.target.value)} placeholder="2627TLS0000" required aria-label="Starting bill number"/></div><small>Last digits increase +1 for each invoice</small></label>
            <label className="field"><span>Bill date</span><div className="input-wrap"><input type="date" value={config.billDate} onChange={e=>updateConfig('billDate',e.target.value)} required/></div><small>Same date on every bill</small></label>
            <label className="field"><span>Amount per invoice (₹)</span><div className="input-wrap amount-field"><span className="rupee">₹</span><input type="number" min="0" max="999999999.99" step="0.01" value={config.amount} onChange={e=>updateConfig('amount',e.target.value)} required/></div><small>Used for rate, totals and amount in words</small></label>
          </div></section>

          <section className="panel"><div className="section-heading"><div className="step">02</div><div><h2>Consignment details</h2><p>Set consignment numbers and a separate date for each PDF</p></div><span className="section-tag">PER INVOICE</span></div>
          <div className="batch-tools"><div className="batch-count"><label htmlFor="count">Number of invoices</label><div className="counter"><button type="button" aria-label="Remove last invoice" disabled={rows.length<=1 || busy} onClick={()=>setCount(String(rows.length-1))}>−</button><input id="count" type="number" min="1" max="200" value={countInput} onChange={e=>setCount(e.target.value)} /><button type="button" aria-label="Add invoice" disabled={rows.length>=200 || busy} onClick={addRow}>+</button></div></div><p>Leave both consignment fields blank to use <b>MULTIPLE</b>.</p></div>
          <div className="rows-head"><span>BILL &nbsp;/&nbsp; #</span><span>CONSIGNMENT NO. 1</span><span>CONSIGNMENT NO. 2 <em>OPTIONAL</em></span><span>CONSIGNMENT DATE</span><span/></div>
          <div className="rows-list">{rows.map((row,i)=><div className="invoice-row" key={row.id}>
            <div className="bill-identity"><span className="bill-index">{String(i+1).padStart(2,'0')}</span><strong title={billNos[i]}>{billNos[i]}</strong></div>
            {invoiceType === "shipment" && (
  <label className="row-field">
    <span className="mobile-label">
      Shipment Number
    </span>

    <input
      type="text"
      value={row.shipmentNumber}
      placeholder="Enter shipment no."
      onChange={(e) =>
        updateRow(row.id, "shipmentNumber", e.target.value)
      }
      aria-label={`Shipment number for ${billNos[i]}`}
      required
    />
  </label>
)}
            <label className="row-field"><span className="mobile-label">Consignment no. 1</span><input value={row.consignment1} placeholder="MULTIPLE" onChange={e=>updateRow(row.id,'consignment1',e.target.value)} aria-label={`Consignment one for ${billNos[i]}`}/></label>
            <label className="row-field"><span className="mobile-label">Consignment no. 2 (optional)</span><input value={row.consignment2} placeholder="Optional" onChange={e=>updateRow(row.id,'consignment2',e.target.value)} aria-label={`Consignment two for ${billNos[i]}`}/></label>
            <label className="row-field"><span className="mobile-label">Consignment date</span><input type="date" value={row.date} onChange={e=>updateRow(row.id,'date',e.target.value)} aria-label={`Consignment date for ${billNos[i]}`}/></label>
            <button type="button" className="icon-button" aria-label={`Delete invoice ${i+1}`} title="Remove row" onClick={()=>removeRow(row.id)} disabled={rows.length===1 || busy}><Icon name="trash" size={16}/></button>
          </div>)}</div>
          <button className="add-row" type="button" onClick={addRow} disabled={rows.length>=200 || busy}><Icon name="plus" size={17}/> Add another invoice</button>
          </section>

          <section className="panel signature-panel">
            <div className="section-heading"><div className="step">03</div><div><h2>Signature image</h2><p>Optional image for all PDFs, positioned where the old signature appeared</p></div><span className="section-tag">APPLIES TO ALL</span></div>
            <div className="signature-settings">
              <label className="signature-upload"><span>Upload signature</span><input type="file" accept="image/png,image/jpeg" onChange={uploadSignature} disabled={busy}/><small>PNG or JPG, up to 5 MB. Transparent PNG works best.</small></label>
              {signaturePreview ? <div className="signature-preview"><img src={signaturePreview} alt="Uploaded signature preview" /><button type="button" onClick={clearSignature} disabled={busy}>Remove signature</button></div> : <div className="signature-empty">No signature uploaded. PDFs will have an empty signature space.</div>}
            </div>
            <p className="signature-disclaimer">This adds an image of a signature, not a certificate-based digital signature. Upload only a signature you are authorized to use.</p>
          </section>

          <section className="generation-card"><div className="generation-content"><div className="gen-icon"><Icon name="download" size={23}/></div><div><h2>Your batch is ready</h2><p>{rows.length} PDF{rows.length===1?'':'s'} &nbsp;·&nbsp; {billNos[0]} {rows.length>1?` → ${billNos[billNos.length-1]}`:''} &nbsp;·&nbsp; ZIP download</p></div></div><button className="generate-button" type="submit" disabled={busy}>{busy?`Generating ${progress}%`:<><Icon name="download" size={18}/> Generate all PDFs</>}</button></section>
          {busy && <div className="progress-track" role="progressbar" aria-valuenow={progress} aria-valuemin="0" aria-valuemax="100"><div style={{width:`${progress}%`}}/></div>}
          {error && <p className="feedback error" role="alert">{error}</p>}
          {success && <p className="feedback success" role="status"><Icon name="check" size={17}/>{success}</p>}
          <p className="privacy-note">PDF generation happens in your browser. Your input is not uploaded to a server. Existing static template details are retained.</p>
        </form>
      </div>
    </main>
  </div>;
}
