import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import axios from 'utils/axios';
import { toast } from 'sonner';

// WhatsApp number cleaner: digits only, 10-digit Indian numbers get the 91 prefix
const cleanWaNumber = (v) => {
  const d = String(v || '').replace(/[^0-9]/g, '');
  return d.length === 10 ? `91${d}` : d;
};

// Calibration dispatches: these Kailtech addresses are pre-selected in CC so the operator does not retype them
// (they can still be removed with the x on the chip). Edit this list only.
const DEFAULT_CALIBRATION_CC = ['dharmendra@kailtech.net', 'calibration@kailtech.com', 'bd3@kailtech.net'];

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const splitEmailText = (text) => String(text || '').split(/[\s,;]+/).map((t) => t.trim()).filter(Boolean);

// 25-Dec-2026: dd/mm/yyyy of an ISO date
const dmy = (v) => String(v || '').slice(0, 10).split('-').reverse().join('/');
const MULTI_INWARD_MAX_BYTES = 17 * 1024 * 1024;

export default function SendBatchDispatchModal({ isOpen, onClose, inwardId, trfId, onSuccess }) {
  // Calibration batch = inwardId (default); Testing batch = trfId (reports of one TRF)
  const isTesting = !inwardId && !!trfId;
  const refId = inwardId || trfId;
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState(null);

  // Form State
  const [toRecipients, setToRecipients] = useState([]);
  const [newToEmail, setNewToEmail] = useState('');
  const [ccRecipients, setCcRecipients] = useState([]);
  const [newCcEmail, setNewCcEmail] = useState('');
  const [referenceType, setReferenceType] = useState('recommended');
  const [poNumber, setPoNumber] = useState('');
  const [customNote, setCustomNote] = useState('');
  const [skipUndoBuffer, setSkipUndoBuffer] = useState(false);
  const [selectedItemIds, setSelectedItemIds] = useState([]);
  const [confirmChecklist, setConfirmChecklist] = useState(false);
  const [confirmResponsibility, setConfirmResponsibility] = useState(false);
  const [confirmTestResponsibility, setConfirmTestResponsibility] = useState(false);
  const [serverBlockers, setServerBlockers] = useState([]);

  // Testing Phase Safeguard State
  const [testMode, setTestMode] = useState(true);
  const [testRecipientEmail, setTestRecipientEmail] = useState('');
  // Tax invoice: calibration = chosen ROW BY ROW (invoiceItemIds); testing = one invoice per TRF (global switch)
  const [includeInvoiceTesting, setIncludeInvoiceTesting] = useState(false);
  const [invoiceItemIds, setInvoiceItemIds] = useState([]);
  const [sendWhatsApp, setSendWhatsApp] = useState(false);
  const [waNumbers, setWaNumbers] = useState([]); // WhatsApp numbers (pre-filled from the directory, fully editable)
  const [newWaNumber, setNewWaNumber] = useState('');

  // Active Hold Countdown State
  const [queuedLogId, setQueuedLogId] = useState(null);
  const [countdownSeconds, setCountdownSeconds] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isCancelling, setIsCancelling] = useState(false);
  const [showFeedbackCard, setShowFeedbackCard] = useState(false);
  const [sentLogId, setSentLogId] = useState(null);
  const [feedbackChecklist, setFeedbackChecklist] = useState({
    cert_numbers_correct: true,
    attachments_open: true,
    invoice_attached: true,
    wording_po_correct: true,
  });
  const [feedbackNotes, setFeedbackNotes] = useState('');
  const [isSubmittingFeedback, setIsSubmittingFeedback] = useState(false);
  const [feedbackSubmitted, setFeedbackSubmitted] = useState(false);

  useEffect(() => {
    if (isOpen && refId) {
      fetchPreviewData();
    } else {
      resetState();
    }
  }, [isOpen, refId]);

  const resetState = () => {
    setData(null);
    setInvoiceItemIds([]);
    setToRecipients([]);
    setCcRecipients([]);
    setNewToEmail('');
    setNewCcEmail('');
    setPoNumber('');
    setCustomNote('');
    setSelectedItemIds([]);
    setConfirmChecklist(false);
    setConfirmResponsibility(false);
    setConfirmTestResponsibility(false);
    setServerBlockers([]);
    setTestMode(true);
    setTestRecipientEmail('');
    setWaNumbers([]);
    setNewWaNumber('');
    setQueuedLogId(null);
    setCountdownSeconds(0);
    setIsSubmitting(false);
    setIsCancelling(false);
    setShowFeedbackCard(false);
    setSentLogId(null);
    setFeedbackNotes('');
    setFeedbackSubmitted(false);
  };

  const fetchPreviewData = async () => {
    setLoading(true);
    try {
      const res = isTesting
        ? await axios.get(`/dispatch/preview-inward`, { params: { trfid: trfId } })
        : await axios.get(`/dispatch/preview/${inwardId}`);
      if (res.data?.status && res.data?.data) {
        const d = res.data.data;
        setData(d);
        setTestMode(Boolean(d.test_mode)); // follow the server setting (DISPATCH_ALLOW_LIVE_CLIENTS); stays true until preview loads
        setToRecipients(d.recipients?.to || []);
        // Calibration: the standard Kailtech CC addresses are pre-selected (merged, no duplicates)
        setCcRecipients(
          [...new Set([...(d.recipients?.cc || []), ...(isTesting ? [] : DEFAULT_CALIBRATION_CC)])]
        );
        setPoNumber(d.po_options?.recommended || '');
        setReferenceType(d.po_options?.recommended_type || 'po_number');

        // Select all approved items by default
        // certificates already sent to the customer start unticked
        const approvedIds = (d.items || [])
          .filter((item) => item.is_approved && !item.sent_on)
          .map((item) => item.id);
        setSelectedItemIds(approvedIds);
        setIncludeInvoiceTesting(Boolean(d.invoices && d.invoices.length > 0));
        // every approved row that has a ready tax invoice starts ticked; the operator can untick any row
        setInvoiceItemIds(
          (d.items || []).filter((item) => item.is_approved && item.invoice_ok === true && !item.sent_on).map((item) => item.id)
        );
        setSendWhatsApp(Boolean(d.whatsapp_ready));
        {
          const pre = cleanWaNumber(d.recipients?.whatsapp);
          setWaNumbers(pre.length >= 11 ? [pre] : []);
        }
      } else {
        toast.error(res.data?.message || 'Failed to load dispatch preview.');
      }
    } catch (err) {
      console.error('Preview error:', err);
      toast.error(err.response?.data?.message || 'Error fetching dispatch preview.');
    } finally {
      setLoading(false);
    }
  };

  // Add / Remove Recipient Chips
  // Type "a@x.com, b@y.com" (or paste a list): every address is added as a chip as soon as a comma / space / semicolon /
  // Enter / leaving the field completes it. Enter is NOT compulsory between addresses.
  const commitEmails = (text, list, setList, setText, final = false) => {
    const tokens = splitEmailText(text);
    const endsWithSeparator = /[\s,;]$/.test(text);
    const toCommit = final || endsWithSeparator ? tokens : tokens.slice(0, -1);
    const keep = final || endsWithSeparator ? [] : tokens.slice(-1);
    const good = [];
    const bad = [];
    toCommit.forEach((t) => (EMAIL_RE.test(t) ? good.push(t) : bad.push(t)));
    if (good.length) setList([...new Set([...list, ...good])]);
    setText([...bad, ...keep].join(' '));
    if (bad.length) toast.error(`Invalid email address: ${bad.join(', ')}`);
  };

  const handleAddToEmail = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      commitEmails(newToEmail, toRecipients, setToRecipients, setNewToEmail, true);
    }
  };

  const handleAddCcEmail = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      commitEmails(newCcEmail, ccRecipients, setCcRecipients, setNewCcEmail, true);
    }
  };

  const removeToEmail = (email) => {
    setToRecipients(toRecipients.filter((e) => e !== email));
  };

  const addWaNumber = () => {
    const n = cleanWaNumber(newWaNumber);
    if (n.length < 11 || n.length > 15) {
      toast.error('Enter a valid WhatsApp number (10 digits, or with country code).');
      return;
    }
    setWaNumbers((prev) => (prev.includes(n) ? prev : [...prev, n]));
    setNewWaNumber('');
  };

  const removeCcEmail = (email) => {
    setCcRecipients(ccRecipients.filter((e) => e !== email));
  };

  const TEST_TO_EMAIL = 'reports@kailtech.in';

  const TEMP_MAIL_DOMAINS = [
    'mailinator.com', 'guerrillamail.com', 'guerrillamail.net', 'guerrillamail.org', 'sharklasers.com',
    '10minutemail.com', '10minutemail.net', 'tempmail.com', 'temp-mail.org', 'temp-mail.io', 'tempmail.net',
    'tempmailo.com', 'throwawaymail.com', 'yopmail.com', 'yopmail.net', 'getnada.com', 'nada.email',
    'dispostable.com', 'trashmail.com', 'trashmail.net', 'maildrop.cc', 'fakeinbox.com', 'mailnesia.com',
    'mintemail.com', 'mohmal.com', 'emailondeck.com', 'moakt.com', 'burnermail.io', 'spamgourmet.com',
    'mytemp.email', 'tempail.com', 'discard.email', 'mailcatch.com', 'inboxkitten.com', 'tmpmail.org',
    'tmpmail.net', 'e4ward.com', 'spambox.us', 'grr.la', 'guerrillamailblock.com', 'tempinbox.com',
  ];
  const isTempMail = (email) => {
    const domain = (email.split('@')[1] || '').toLowerCase();
    return TEMP_MAIL_DOMAINS.some((d) => domain === d || domain.endsWith('.' + d));
  };

  const parseTestRecipients = (value) =>
    [...new Set((value || '').split(/[\s,;]+/).map((a) => a.trim().toLowerCase()).filter(Boolean))];

  const isValidEmail = (email) => {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  };

  // Toggle item selection
  const toggleItem = (id) => {
    if (selectedItemIds.includes(id)) {
      setSelectedItemIds(selectedItemIds.filter((i) => i !== id));
    } else {
      setSelectedItemIds([...selectedItemIds, id]);
    }
  };

  // 25-Dec-2026: certificates of other inwards (same customer and reporting customer) in the same e-mail.
  // Their rows join data.items, so the invoice column, blockers and counts work the same for them.
  const addedInwards = [...new Set((data?.items || []).map((i) => i.inward_id).filter(Boolean))];
  const toggleInward = (o) => {
    const adding = !addedInwards.includes(o.inward_id);
    const rowIds = o.items.map((i) => i.id);
    const unsent = o.items.filter((i) => !i.sent_on);
    setData((d) => {
      const items = adding ? [...d.items, ...o.items] : d.items.filter((i) => i.inward_id !== o.inward_id);
      const bytes = items.reduce((sum, i) => sum + (i.file_size_bytes || 0), 0);
      const multi = items.some((i) => i.inward_id);
      return {
        ...d,
        items,
        summary: {
          ...d.summary,
          base: d.summary?.base || d.summary,
          ...(multi
            ? { total_bytes: bytes, total_formatted: `${(bytes / 1048576).toFixed(2)} MB`, split_required: false }
            : d.summary?.base || d.summary),
        },
      };
    });
    setSelectedItemIds((prev) => (adding ? [...prev, ...unsent.map((i) => i.id)] : prev.filter((id) => !rowIds.includes(id))));
    setInvoiceItemIds((prev) =>
      adding ? [...prev, ...unsent.filter((i) => i.invoice_ok === true).map((i) => i.id)] : prev.filter((id) => !rowIds.includes(id))
    );
    const others = (data?.others || []).filter((x) => addedInwards.includes(x.inward_id) && x.inward_id !== o.inward_id);
    const keep = new Set([
      ...(data?.recipients?.to || []), ...(data?.recipients?.cc || []), ...DEFAULT_CALIBRATION_CC,
      ...others.flatMap((x) => [...x.to, ...x.cc]),
    ]);
    if (adding) {
      setToRecipients((prev) => [...new Set([...prev, ...o.to])]);
      setCcRecipients((prev) => [...new Set([...prev, ...o.cc.filter((e) => !o.to.includes(e) && !toRecipients.includes(e))])]);
    } else {
      setToRecipients((prev) => prev.filter((e) => keep.has(e) || !o.to.includes(e)));
      setCcRecipients((prev) => prev.filter((e) => keep.has(e) || !o.cc.includes(e)));
    }
  };

  // Handle PO selection toggle
  const handleReferenceSelect = (type, value) => {
    setReferenceType(type);
    setPoNumber(value);
  };

  // Submit / Queue Dispatch
  const handleQueueDispatch = async () => {
    const isTestDispatch = testMode || data?.test_mode;
    // Pending (un-entered) typed addresses are picked up so Enter is not mandatory
    const pendingToList = splitEmailText(newToEmail);
    const pendingCcList = splitEmailText(newCcEmail);
    const badPending = [...pendingToList, ...pendingCcList].filter((t) => !isValidEmail(t));
    if (badPending.length) {
      toast.error(`Invalid email address: ${badPending.join(', ')}. Correct or remove it before sending.`);
      return;
    }
    const finalTo = isTestDispatch
      ? [TEST_TO_EMAIL]
      : [...new Set([...toRecipients, ...pendingToList])];
    const finalCc = [...new Set([...ccRecipients, ...pendingCcList])];
    if (finalTo.length === 0) {
      toast.error('Please specify at least one "To" recipient email.');
      return;
    }
    if (selectedItemIds.length === 0) {
      toast.error('Please select at least one certificate to dispatch.');
      return;
    }
    if (!poNumber.trim()) {
      toast.error('Please specify a P.O. Number or Reference.');
      return;
    }
    if (testMode) {
      const effectiveTestEmail = testRecipientEmail.trim() || TEST_TO_EMAIL;
      const testList = parseTestRecipients(effectiveTestEmail);
      if (testList.length === 0 || testList.some((a) => !isValidEmail(a))) {
        toast.error('Pilot testing requires valid test recipient email address(es), separated by commas.');
        return;
      }
      if (testList.length > 5) {
        toast.error('Please enter at most 5 test recipient addresses.');
        return;
      }
      if (testList.some((a) => isTempMail(a))) {
        toast.error('Temporary / disposable email addresses are not allowed for pilot testing. Please use a real mailbox.');
        return;
      }
    }

    setServerBlockers([]);
    setIsSubmitting(true);
    try {
      const payload = {
        ...(isTesting ? { trf_id: trfId } : { inward_id: inwardId }),
        po_number: poNumber.trim(),
        reference_type: referenceType,
        to_recipients: finalTo,
        cc_recipients: finalCc,
        selected_item_ids: selectedItemIds,
        ...(isTesting
          ? {}
          : { inward_ids: [...new Set((data?.items || []).filter((i) => i.inward_id && selectedItemIds.includes(i.id)).map((i) => i.inward_id))] }),
        custom_note: customNote.trim() || null,
        skip_undo_buffer: skipUndoBuffer,
        test_mode: testMode,
        test_recipient_email: parseTestRecipients(testRecipientEmail.trim() || TEST_TO_EMAIL).join(', '),
        declaration_confirmed: true,
        include_invoice: includeInvoice,
        // calibration: exactly which certificate rows carry the tax invoice (new, additive key)
        ...(isTesting ? {} : { invoice_item_ids: invoiceItemIds.filter((id) => selectedItemIds.includes(id)) }),
        send_whatsapp: Boolean(data?.whatsapp_ready) && sendWhatsApp && waNumbers.length > 0,
        whatsapp_phone: data?.recipients?.whatsapp || null,
        whatsapp_recipients: waNumbers,
      };

      const res = await axios.post('/dispatch/queue', payload);
      if (res.data?.status) {
        toast.success(res.data.message || 'Dispatch scheduled successfully.');
        if (res.data.undo_window_minutes > 0) {
          setQueuedLogId(res.data.log_id);
          setCountdownSeconds(res.data.undo_window_minutes * 60);
        } else if (res.data.test_mode) {
          setSentLogId(res.data.log_id);
          setShowFeedbackCard(true);
        } else {
          onSuccess && onSuccess(res.data);
          onClose();
        }
      } else {
        toast.error(res.data?.message || 'Failed to schedule dispatch.');
      }
    } catch (err) {
      console.error('Queue error:', err);
      if (err.response?.data?.blockers?.length) {
        setServerBlockers(err.response.data.blockers);
        toast.error('Dispatch stopped - no email was sent. See the reasons shown in red on screen.');
      } else {
        toast.error(err.response?.data?.message || (err.response?.data?.errors && String(Object.values(err.response.data.errors)[0] ?? '').replace(/,.*$/, '')) || 'Error queueing dispatch.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  // Submit Pilot Feedback
  const handleSubmitFeedback = async () => {
    if (!sentLogId) return;
    setIsSubmittingFeedback(true);
    try {
      const res = await axios.post('/dispatch/feedback', {
        log_id: sentLogId,
        checklist: feedbackChecklist,
        notes: feedbackNotes.trim(),
      });
      if (res.data?.status) {
        toast.success('Thank you! Pilot feedback recorded successfully.');
        setFeedbackSubmitted(true);
        setTimeout(() => {
          onSuccess && onSuccess();
          onClose();
        }, 1200);
      }
    } catch {
      toast.error('Failed to save pilot feedback.');
    } finally {
      setIsSubmittingFeedback(false);
    }
  };

  // Cancel queued hold
  const handleCancelHold = async () => {
    if (!queuedLogId) return;
    setIsCancelling(true);
    try {
      const res = await axios.post('/dispatch/cancel', {
        log_id: queuedLogId,
        reason: 'Cancelled by operator via modal countdown',
      });
      if (res.data?.status) {
        toast.success('Dispatch cancelled successfully. No emails will leave.');
        setQueuedLogId(null);
        setCountdownSeconds(0);
      } else {
        toast.error(res.data?.message || 'Could not cancel dispatch.');
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Error cancelling dispatch.');
    } finally {
      setIsCancelling(false);
    }
  };

  // Live countdown ticker
  useEffect(() => {
    let timer;
    if (countdownSeconds > 0) {
      timer = setInterval(() => {
        setCountdownSeconds((prev) => {
          if (prev <= 1) {
            clearInterval(timer);
            toast.success('15-minute grace window concluded. Dispatch released.');
            onClose();
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => clearInterval(timer);
  }, [countdownSeconds]);

  const formatCountdown = (secs) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m}m ${s < 10 ? '0' : ''}${s}s`;
  };

  // WhatsApp share link builder
  const getWhatsAppUrl = () => {
    const phone = (data?.recipients?.whatsapp || '').replace(/[^0-9]/g, '');
    const clientPhone = phone.length === 10 ? `91${phone}` : phone;
    const certCount = selectedItemIds.length;
    const invNo = data?.invoices?.[0]?.invoiceno || 'N/A';
    const text = encodeURIComponent(
      `Hello, Kailtech Test & Research Centre has completed and dispatched ${certCount} test/calibration certificate(s) against P.O. No: ${poNumber}. Linked Tax Invoice: ${invNo}. Copies sent to your email (${toRecipients.join(', ')}). Thank you!`
    );
    return `https://wa.me/${clientPhone}?text=${text}`;
  };

  if (!isOpen) return null;

  // Row-wise invoice choice (calibration). includeInvoice = at least one ticked certificate carries its invoice.
  const invoiceRowsOn = isTesting ? [] : invoiceItemIds.filter((id) => selectedItemIds.includes(id));
  const includeInvoice = isTesting ? includeInvoiceTesting : invoiceRowsOn.length > 0;
  const invoiceEligibleIds = (data?.items || []).filter((it) => it.is_approved && it.invoice_ok === true).map((it) => it.id);
  const setIncludeInvoice = (on) => {
    if (isTesting) setIncludeInvoiceTesting(on);
    else setInvoiceItemIds(on ? invoiceEligibleIds : []);
  };
  const toggleInvoiceRow = (id) =>
    setInvoiceItemIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  const invoiceNosOn = [
    ...new Set((data?.items || []).filter((it) => invoiceRowsOn.includes(it.id)).map((it) => it.invoice_no).filter(Boolean)),
  ];
  const multiInvoice = !isTesting && invoiceNosOn.length > 1;

  // Why this dispatch cannot go out (checked here for the ticked certificates; the server re-checks on send)
  const blockers = (data?.items || [])
    .filter((it) => selectedItemIds.includes(it.id))
    .flatMap((it) => {
      const list = [];
      if (!it.pdf_exists) {
        list.push({ item_id: it.id, certificate: it.certificateno, name: it.name, reason: 'The certificate PDF file is missing on the server, so it cannot be attached.' });
      }
      if (isTesting ? includeInvoice && it.invoice_ok === false : invoiceItemIds.includes(it.id) && it.invoice_ok === false) {
        list.push({ item_id: it.id, certificate: it.certificateno, name: it.name, reason: it.invoice_reason || 'No tax invoice is ready for this certificate.' });
      }
      return list;
    });
  if (multiInvoice) {
    blockers.push({
      item_id: 0,
      certificate: 'Tax invoice',
      name: invoiceNosOn.join(', '),
      reason: `The rows ticked for a tax invoice belong to ${invoiceNosOn.length} different invoices (${invoiceNosOn.join(', ')}). One e-mail can carry one invoice: untick the rows of the other invoice(s).`,
    });
  }
  const selectedBytes = (data?.items || []).filter((i) => selectedItemIds.includes(i.id)).reduce((sum, i) => sum + (i.file_size_bytes || 0), 0);
  if ((data?.items || []).some((i) => i.inward_id && selectedItemIds.includes(i.id)) && selectedBytes > MULTI_INWARD_MAX_BYTES) {
    blockers.push({
      item_id: 0,
      certificate: 'E-mail size',
      name: `${(selectedBytes / 1048576).toFixed(1)} MB`,
      reason: 'Certificates of several inwards can be at most 17 MB in one e-mail. Untick some inwards and send them separately.',
    });
  }
  const problemItemIds = [...new Set(blockers.map((b) => b.item_id))];

  const allConfirmed =
    confirmChecklist && confirmResponsibility && (!(data?.test_mode || testMode) || confirmTestResponsibility) && blockers.length === 0;

  // 18-Nov-2026: rendered into <body> - inside the table's sticky Actions cell the fixed modal was clipped under the page header (title cut, top not reachable)
  return createPortal(
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 overflow-y-auto overflow-x-hidden whitespace-normal">
      <div className="relative w-full max-w-4xl max-h-[90vh] flex flex-col rounded-2xl bg-white shadow-2xl dark:bg-gray-900 border border-gray-200 dark:border-gray-800">
        {/* Top Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 dark:border-gray-800 bg-gradient-to-r from-blue-900 to-indigo-900 text-white rounded-t-2xl">
          <div className="flex items-center gap-3">
            <div>
              <h2 className="text-lg font-bold tracking-tight">
                Send Reports & Tax Invoice to Client
              </h2>
              <p className="text-xs text-blue-200">
                {isTesting ? `TRF #${trfId}` : `Inward #${inwardId}`} · Consolidated Dispatch Package (Lab Owner Standard)
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-gray-300 hover:text-white p-1 rounded-lg hover:bg-white/10 transition-colors"
          >
            &times;
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto overflow-x-hidden p-6 space-y-6 break-words">
          {loading ? (
            <div className="flex flex-col items-center justify-center py-16 space-y-3">
              <div className="h-10 w-10 animate-spin rounded-full border-4 border-blue-600 border-t-transparent" />
              <p className="text-sm font-medium text-gray-500">
                Analyzing certificates, PDF attachments, and billing data...
              </p>
            </div>
          ) : showFeedbackCard ? (
            <div className="py-8 px-4 space-y-6 text-center max-w-lg mx-auto">
              <div className="w-16 h-16 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto text-3xl shadow-inner font-bold">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M16.7 5.3a1 1 0 010 1.4l-7.5 7.5a1 1 0 01-1.4 0L3.3 9.7a1 1 0 111.4-1.4l3.8 3.8 6.8-6.8a1 1 0 011.4 0z" clipRule="evenodd" /></svg>
              </div>
              <div>
                <h3 className="text-lg font-bold text-gray-900 dark:text-white">
                  Pilot Test Email Dispatched Successfully!
                </h3>
                <p className="text-xs text-gray-500 mt-1.5">
                  Delivered to: <strong className="text-emerald-700 dark:text-emerald-300 font-mono">{testRecipientEmail}</strong>
                </p>
                <div className="mt-2 p-2 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 rounded-lg text-amber-800 dark:text-amber-300 text-xs font-semibold">
                  Safe Pilot Phase: Real customer received ZERO emails.
                </div>
              </div>

              {/* 4-Point Pilot Checklist */}
              <div className="bg-gray-50 dark:bg-gray-800/60 p-4 rounded-xl border border-gray-200 dark:border-gray-700 text-left space-y-3">
                <span className="text-xs font-bold uppercase tracking-wider text-gray-600 dark:text-gray-300 block mb-1">
                  Tester Verification Checklist:
                </span>
                <label className="flex items-center gap-2.5 text-xs text-gray-800 dark:text-gray-200 cursor-pointer font-medium">
                  <input
                    type="checkbox"
                    checked={feedbackChecklist.cert_numbers_correct}
                    onChange={(e) => setFeedbackChecklist({ ...feedbackChecklist, cert_numbers_correct: e.target.checked })}
                    className="rounded text-emerald-600 focus:ring-0"
                  />
                  <span>1. Certificate & Report numbers match correctly</span>
                </label>
                <label className="flex items-center gap-2.5 text-xs text-gray-800 dark:text-gray-200 cursor-pointer font-medium">
                  <input
                    type="checkbox"
                    checked={feedbackChecklist.attachments_open}
                    onChange={(e) => setFeedbackChecklist({ ...feedbackChecklist, attachments_open: e.target.checked })}
                    className="rounded text-emerald-600 focus:ring-0"
                  />
                  <span>2. All PDF certificate attachments open without error</span>
                </label>
                <label className="flex items-center gap-2.5 text-xs text-gray-800 dark:text-gray-200 cursor-pointer font-medium">
                  <input
                    type="checkbox"
                    checked={feedbackChecklist.invoice_attached}
                    onChange={(e) => setFeedbackChecklist({ ...feedbackChecklist, invoice_attached: e.target.checked })}
                    className="rounded text-emerald-600 focus:ring-0"
                  />
                  <span>3. Tax Invoice attached and amount matches</span>
                </label>
                <label className="flex items-center gap-2.5 text-xs text-gray-800 dark:text-gray-200 cursor-pointer font-medium">
                  <input
                    type="checkbox"
                    checked={feedbackChecklist.wording_po_correct}
                    onChange={(e) => setFeedbackChecklist({ ...feedbackChecklist, wording_po_correct: e.target.checked })}
                    className="rounded text-emerald-600 focus:ring-0"
                  />
                  <span>4. Subject line & P.O. reference are accurate</span>
                </label>

                <div className="pt-2 border-t border-gray-200 dark:border-gray-700">
                  <label className="block text-[11px] font-semibold text-gray-600 dark:text-gray-400 mb-1">
                    Tester Notes / Observations (Optional):
                  </label>
                  <textarea
                    rows={2}
                    value={feedbackNotes}
                    onChange={(e) => setFeedbackNotes(e.target.value)}
                    placeholder="e.g. Layout looks crisp, certificates downloaded fast, ready for pilot client."
                    className="w-full text-xs rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 p-2 outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              <div className="flex items-center justify-center gap-3 pt-2">
                <button
                  type="button"
                  disabled={isSubmittingFeedback || feedbackSubmitted}
                  onClick={handleSubmitFeedback}
                  className="px-6 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-lg shadow-md transition-all active:scale-95"
                >
                  {isSubmittingFeedback ? 'Saving Feedback...' : feedbackSubmitted ? 'Feedback Saved' : 'Submit Pilot Feedback'}
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 text-xs font-semibold text-gray-500 hover:text-gray-700"
                >
                  Close Window
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* Active Countdown Banner (If scheduled hold is active) */}
              {countdownSeconds > 0 && (
                <div className="flex items-center justify-between p-4 bg-amber-50 border border-amber-200 rounded-xl dark:bg-amber-950/40 dark:border-amber-800 text-amber-900 dark:text-amber-200 animate-pulse">
                  <div className="flex items-center gap-3">
                    <span className="text-xl">⏳</span>
                    <div>
                      <p className="text-sm font-bold">
                        15-Minute Undo Hold Active: Dispatches in {formatCountdown(countdownSeconds)}
                      </p>
                      <p className="text-xs text-amber-700 dark:text-amber-300">
                        Emails are currently held on the server. You can cancel now with zero emails sent.
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={handleCancelHold}
                    disabled={isCancelling}
                    className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white text-xs font-bold rounded-lg shadow transition-colors"
                  >
                    {isCancelling ? 'Cancelling...' : 'Cancel / Undo Dispatch'}
                  </button>
                </div>
              )}

              {/* Transparent Test Mode Banner */}
              {(data?.test_mode || testMode) && (
                <div className="p-3.5 bg-amber-500 text-white rounded-xl shadow-sm text-xs font-bold flex items-center gap-2">
                  <span>TEST MODE. Emails are sent to internal test addresses only. Nothing is sent to the customer yet.</span>
                </div>
              )}

              {/* 24h Duplicate Guard Warning */}
              {data?.duplicate_guard?.already_sent && (
                <div className="p-3 bg-yellow-50 border border-yellow-200 rounded-lg text-yellow-800 text-xs flex items-center justify-between">
                  <span>
                    <strong>Duplicate Dispatch Notice:</strong> This inward was already dispatched within the last 24 hours (
                    {new Date(data.duplicate_guard.last_sent_at).toLocaleString()} by {data.duplicate_guard.sent_by_name}).
                  </span>
                </div>
              )}

              {/* Client & Clearance Card */}
              <div className="p-4 bg-gray-50 dark:bg-gray-800/60 rounded-xl border border-gray-200 dark:border-gray-700 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <span className="text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                    Customer Name
                  </span>
                  <h3 className="text-base font-bold text-gray-900 dark:text-white">
                    {data?.customer_name}
                  </h3>
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold ${
                      data?.financial_clearance?.cleared
                        ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-300'
                        : 'bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-300'
                    }`}
                  >
                    {data?.financial_clearance?.cleared ? '' : ''}
                    {data?.financial_clearance?.reason}
                  </span>
                  {data?.summary?.missing_pdf_count > 0 && (
                    <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold bg-red-100 text-red-800 dark:bg-red-900/50 dark:text-red-300">
                      {data.summary.missing_pdf_count} PDF(s) Missing
                    </span>
                  )}
                </div>
              </div>

              {/* P.O. / Reference Selector */}
              <div className="space-y-2">
                <label className="block text-sm font-bold text-gray-700 dark:text-gray-300">
                  Select P.O. / Delivery Challan Reference for Email Subject & Body
                </label>
                <div className="grid grid-cols-1 md:grid-cols-4 gap-2 [&>*]:min-w-0">
                  {data?.po_options?.invoice_po && (
                    <button
                      type="button"
                      onClick={() => handleReferenceSelect('invoice_po', data.po_options.invoice_po)}
                      className={`p-2.5 rounded-lg border text-left text-xs transition-all ${
                        poNumber === data.po_options.invoice_po
                          ? 'border-blue-600 bg-blue-50 text-blue-900 dark:bg-blue-950/40 dark:border-blue-500 font-bold'
                          : 'border-gray-200 dark:border-gray-700 hover:bg-gray-50 text-gray-700'
                      }`}
                    >
                      <div className="text-[10px] uppercase font-bold text-gray-400">Invoice P.O.</div>
                      <div className="truncate">{data.po_options.invoice_po}</div>
                    </button>
                  )}
                  {data?.po_options?.inward_po && (
                    <button
                      type="button"
                      onClick={() => handleReferenceSelect('inward_po', data.po_options.inward_po)}
                      className={`p-2.5 rounded-lg border text-left text-xs transition-all ${
                        poNumber === data.po_options.inward_po
                          ? 'border-blue-600 bg-blue-50 text-blue-900 dark:bg-blue-950/40 dark:border-blue-500 font-bold'
                          : 'border-gray-200 dark:border-gray-700 hover:bg-gray-50 text-gray-700'
                      }`}
                    >
                      <div className="text-[10px] uppercase font-bold text-gray-400">Inward P.O.</div>
                      <div className="truncate">{data.po_options.inward_po}</div>
                    </button>
                  )}
                  {data?.po_options?.challan_no && (
                    <button
                      type="button"
                      onClick={() => handleReferenceSelect('challan_no', data.po_options.challan_no)}
                      className={`p-2.5 rounded-lg border text-left text-xs transition-all ${
                        poNumber === data.po_options.challan_no
                          ? 'border-blue-600 bg-blue-50 text-blue-900 dark:bg-blue-950/40 dark:border-blue-500 font-bold'
                          : 'border-gray-200 dark:border-gray-700 hover:bg-gray-50 text-gray-700'
                      }`}
                    >
                      <div className="text-[10px] uppercase font-bold text-gray-400">Delivery Challan</div>
                      <div className="truncate">{data.po_options.challan_no}</div>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleReferenceSelect('inward_ref', data?.po_options?.inward_ref)}
                    className={`p-2.5 rounded-lg border text-left text-xs transition-all ${
                      poNumber === data?.po_options?.inward_ref
                        ? 'border-blue-600 bg-blue-50 text-blue-900 dark:bg-blue-950/40 dark:border-blue-500 font-bold'
                        : 'border-gray-200 dark:border-gray-700 hover:bg-gray-50 text-gray-700'
                    }`}
                  >
                    <div className="text-[10px] uppercase font-bold text-gray-400">Inward Ref</div>
                    <div className="truncate">{data?.po_options?.inward_ref}</div>
                  </button>
                </div>
                <input
                  type="text"
                  value={poNumber}
                  onChange={(e) => {
                    setPoNumber(e.target.value);
                    setReferenceType('custom');
                  }}
                  className="w-full text-sm rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 px-3 py-2 outline-none focus:ring-2 focus:ring-blue-500"
                  autoComplete="off"
                  placeholder="Enter or customize P.O. / Work Order Number"
                />
              </div>

              {/* Recipients Management */}
              <div className="space-y-4 rounded-xl border border-gray-200 dark:border-gray-700 p-4">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-bold text-gray-900 dark:text-white">
                    Recipients & Notification Channels
                  </h4>
                  {data?.recipients?.whatsapp && (
                    <a
                      href={getWhatsAppUrl()}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold shadow transition-colors"
                    >
                      <span>Share via WhatsApp</span>
                    </a>
                  )}
                </div>

                {/* Dispatch Target Mode Toggle: Live Client vs Test Mode */}
                <div className="p-3.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50/80 dark:bg-gray-800/50 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-gray-900 dark:text-white uppercase tracking-wider">
                        Dispatch Target Mode:
                      </span>
                      {testMode ? (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-100 text-amber-900 dark:bg-amber-900/60 dark:text-amber-200 border border-amber-300">
                          Test Mode (Clients Safe)
                        </span>
                      ) : (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-100 text-emerald-900 dark:bg-emerald-900/60 dark:text-emerald-200 border border-emerald-300">
                          Official Live Client Dispatch
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-gray-500 dark:text-gray-400 mt-0.5">
                      {testMode
                        ? "Test copies will be delivered ONLY to your specified test address (e.g. reports@kailtech.in). Real clients receive nothing."
                        : "Official Release: Documents will be transmitted directly to the client's Quality Desk & Accounts Desk."}
                    </p>
                  </div>

                  <div className="inline-flex rounded-lg border border-gray-300 dark:border-gray-600 p-0.5 bg-white dark:bg-gray-900 shadow-sm shrink-0">
                    <button
                      type="button"
                      onClick={() => setTestMode(false)}
                      disabled={Boolean(data?.test_mode)}
                      title={data?.test_mode ? 'Server is currently locked in safe staging mode (DISPATCH_ALLOW_LIVE_CLIENTS=false)' : 'Switch to Live Customer Dispatch'}
                      className={`px-3 py-1.5 text-xs font-bold rounded-md transition-all ${
                        !testMode
                          ? 'bg-emerald-600 text-white shadow'
                          : data?.test_mode
                          ? 'text-gray-400 cursor-not-allowed opacity-50'
                          : 'text-gray-600 dark:text-gray-300 hover:text-gray-900 hover:bg-gray-100'
                      }`}
                    >
                      Live Client
                    </button>
                    <button
                      type="button"
                      onClick={() => setTestMode(true)}
                      className={`px-3 py-1.5 text-xs font-bold rounded-md transition-all ${
                        testMode
                          ? 'bg-amber-500 text-white shadow'
                          : 'text-gray-600 dark:text-gray-300 hover:text-gray-900 hover:bg-gray-100'
                      }`}
                    >
                      Test Mode
                    </button>
                  </div>
                </div>

                {/* Testing Phase Safeguard Card - Visible in Test Mode */}
                {testMode && (
                  <div className="p-3.5 rounded-xl border border-amber-300 bg-amber-50/80 dark:bg-amber-950/40 dark:border-amber-800 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-amber-900 dark:text-amber-200 flex items-center gap-1.5">
                        <span>Internal Pilot Test — Real Clients 100% Untouched</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => setTestRecipientEmail(TEST_TO_EMAIL)}
                        className="text-[10px] underline font-bold text-amber-800 hover:text-amber-950 dark:text-amber-300"
                      >
                        + Use {TEST_TO_EMAIL}
                      </button>
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-amber-900 dark:text-amber-300 mb-1">
                        Send Pilot Test Email To (up to 5 addresses, separated by commas):
                      </label>
                      <input
                        type="text"
                        autoComplete="off"
                        value={testRecipientEmail}
                        onChange={(e) => setTestRecipientEmail(e.target.value)}
                        placeholder="e.g. reports@kailtech.in, yourname@kailtech.in"
                        className="w-full text-xs rounded-lg border border-amber-300 dark:border-amber-700 bg-white dark:bg-gray-800 p-2 outline-none focus:ring-2 focus:ring-amber-500 font-mono"
                      />
                      <p className="text-[10px] text-amber-700 dark:text-amber-400 mt-1">
                        Confidentiality Safeguard: For safety during testing, emails are dispatched ONLY to the address(es) entered here. Customers will receive NOTHING. You are solely responsible for the documents once sent.
                      </p>
                    </div>
                  </div>
                )}

                {/* Display Intended Customer Recipients for Verification - Visible ONLY in Test Mode */}
                {(testMode || data?.test_mode) && (
                  <div className="p-3 bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 rounded-xl text-xs space-y-1">
                    <div className="font-bold text-blue-950 dark:text-blue-200 flex items-center gap-1.5">
                      <span>When live, this dispatch would be delivered to:</span>
                    </div>
                    <div className="text-blue-900 dark:text-blue-300 pl-5 text-[11px]">
                      <div><strong>Customer Primary (To):</strong> {toRecipients.join(', ') || 'No customer email registered'}</div>
                      {ccRecipients.length > 0 && (
                        <div><strong>Customer Accounts (CC):</strong> {ccRecipients.join(', ')}</div>
                      )}
                    </div>
                    <div className="text-[10px] text-blue-600 dark:text-blue-400 pl-5 italic">
                      (Verify these customer addresses are correct in directory records before live rollout)
                    </div>
                  </div>
                )}

                {/* TO field */}
                {(testMode || data?.test_mode) ? (
                  <div>
                    <label className="block text-xs font-bold text-gray-600 dark:text-gray-300 mb-1">
                      &quot;To&quot; Primary Recipient (fixed during pilot testing)
                    </label>
                    <div className="flex items-center gap-1.5 p-2 rounded-lg border border-gray-300 dark:border-gray-700 bg-gray-100 dark:bg-gray-800 min-h-[42px]">
                      <span className="inline-flex items-center bg-blue-100 text-blue-900 dark:bg-blue-900/60 dark:text-blue-200 text-xs px-2.5 py-1 rounded-full font-medium">
                        {TEST_TO_EMAIL}
                      </span>
                    </div>
                  </div>
                ) : (
                <div>
                  <label className="block text-xs font-bold text-gray-600 dark:text-gray-300 mb-1">
                    &quot;To&quot; Primary Recipients (Quality / Technical Desk)
                  </label>
                  <div className="flex flex-wrap items-center gap-1.5 p-2 rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 min-h-[42px]">
                    {toRecipients.map((email) => (
                      <span
                        key={email}
                        className="inline-flex items-center gap-1 bg-blue-100 text-blue-900 dark:bg-blue-900/60 dark:text-blue-200 text-xs px-2.5 py-1 rounded-full font-medium"
                      >
                        {email}
                        <button
                          type="button"
                          onClick={() => removeToEmail(email)}
                          className="hover:text-red-600 text-blue-500"
                        >
                          ×
                        </button>
                      </span>
                    ))}
                    <input
                      type="text"
                      value={newToEmail}
                      onChange={(e) => commitEmails(e.target.value, toRecipients, setToRecipients, setNewToEmail)}
                      onBlur={() => newToEmail.trim() && commitEmails(newToEmail, toRecipients, setToRecipients, setNewToEmail, true)}
                      onKeyDown={handleAddToEmail}
                      placeholder={toRecipients.length === 0 ? 'Type email(s), separate with comma...' : '+ add more...'}
                      className="flex-1 min-w-[140px] text-xs bg-transparent border-none outline-none py-1"
                    />
                  </div>
                </div>

                )}

                {/* CC field */}
                <div>
                  <label className="block text-xs font-bold text-gray-600 dark:text-gray-300 mb-1">
                    &quot;CC&quot; Secondary Recipients (Accounts / Finance / Invoices)
                  </label>
                  <div className="flex flex-wrap items-center gap-1.5 p-2 rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 min-h-[42px]">
                    {ccRecipients.map((email) => (
                      <span
                        key={email}
                        className="inline-flex items-center gap-1 bg-emerald-100 text-emerald-900 dark:bg-emerald-900/60 dark:text-emerald-200 text-xs px-2.5 py-1 rounded-full font-medium"
                      >
                        {email}
                        <button
                          type="button"
                          onClick={() => removeCcEmail(email)}
                          className="hover:text-red-600 text-emerald-500"
                        >
                          ×
                        </button>
                      </span>
                    ))}
                    <input
                      type="text"
                      value={newCcEmail}
                      onChange={(e) => commitEmails(e.target.value, ccRecipients, setCcRecipients, setNewCcEmail)}
                      onBlur={() => newCcEmail.trim() && commitEmails(newCcEmail, ccRecipients, setCcRecipients, setNewCcEmail, true)}
                      onKeyDown={handleAddCcEmail}
                      placeholder={ccRecipients.length === 0 ? 'Type CC email(s), separate with comma...' : '+ add more...'}
                      className="flex-1 min-w-[140px] text-xs bg-transparent border-none outline-none py-1"
                    />
                  </div>
                </div>

                {/* WhatsApp copy: shown ONLY when WhatsApp sending is configured on the server (whatsapp_ready) */}
                {data?.whatsapp_ready && (
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-3.5 dark:border-emerald-800 dark:bg-emerald-950/20">
                    <label className="flex items-center gap-2 text-xs font-bold text-gray-800 dark:text-gray-100">
                      <input
                        type="checkbox"
                        checked={sendWhatsApp}
                        onChange={(e) => setSendWhatsApp(e.target.checked)}
                      />
                      Also send the same documents on WhatsApp (one message per number, same zip as the email)
                    </label>
                    {sendWhatsApp && (
                      <div className="mt-2">
                        <div className="flex flex-wrap items-center gap-1.5 p-2 rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 min-h-[42px]">
                          {waNumbers.map((n) => (
                            <span key={n} className="inline-flex items-center gap-1 bg-emerald-100 text-emerald-900 dark:bg-emerald-900/60 dark:text-emerald-200 text-xs px-2.5 py-1 rounded-full font-medium">
                              +{n}
                              <button type="button" onClick={() => setWaNumbers((prev) => prev.filter((x) => x !== n))} className="hover:text-red-600 text-emerald-500">×</button>
                            </span>
                          ))}
                          <input
                            type="tel"
                            value={newWaNumber}
                            onChange={(e) => setNewWaNumber(e.target.value)}
                            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); addWaNumber(); } }}
                            placeholder={waNumbers.length === 0 ? 'Type WhatsApp number & press Enter...' : '+ add more...'}
                            className="flex-1 min-w-[140px] text-xs bg-transparent border-none outline-none py-1"
                          />
                        </div>
                        <p className="text-[11px] text-gray-500 dark:text-gray-400 mt-1">
                          {testMode
                            ? 'Test Mode: WhatsApp goes ONLY to the lab test number, never to these client numbers.'
                            : 'Pre-filled from the customer directory; edit, add or remove numbers as needed.'}
                        </p>
                      </div>
                    )}
                  </div>
                )}

                {/* Available Customer Contacts Quick Picker */}
                {data?.recipients?.available_contacts && data.recipients.available_contacts.length > 0 && (
                  <div className="rounded-xl border border-blue-200 bg-blue-50/60 p-3.5 dark:border-blue-800 dark:bg-blue-950/30">
                    <div className="mb-2 flex items-center justify-between">
                      <span className="text-xs font-bold text-blue-950 dark:text-blue-100 flex items-center gap-1.5">
                        <svg className="w-4 h-4 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z"/></svg>
                        Customer Directory Contacts ({data.recipients.available_contacts.length})
                      </span>
                      <span className="text-[11px] text-blue-700 dark:text-blue-300">Click to add email to To / CC or send via WhatsApp</span>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                      {data.recipients.available_contacts.map((contact) => (
                        <div key={contact.id} className="flex items-center justify-between rounded-lg border border-blue-100 bg-white p-2.5 shadow-2xs dark:border-gray-700 dark:bg-gray-800">
                          <div className="min-w-0 pr-2">
                            <div className="text-xs font-bold text-gray-800 dark:text-gray-200 truncate">{contact.name}</div>
                            <div className="text-[11px] text-gray-500 truncate">
                              {contact.department && contact.department !== '-' && <span>{contact.department} · </span>}
                              {contact.designation && contact.designation !== '-' && <span>{contact.designation} · </span>}
                              {contact.email && <span className="font-mono text-blue-600">{contact.email}</span>}
                              {contact.mobile && contact.mobile !== '-' && <span className="text-gray-600"> ({contact.mobile})</span>}
                            </div>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            {contact.email && contact.email.includes('@') && (
                              <>
                                <button
                                  type="button"
                                  title="Add to 'To' recipient list"
                                  onClick={() => {
                                    const em = contact.email.trim();
                                    if (!toRecipients.includes(em)) {
                                      setToRecipients(prev => [...prev, em]);
                                      toast.success(`Added ${contact.name} to To`);
                                    }
                                  }}
                                  className="rounded bg-blue-100 px-2 py-0.5 text-[11px] font-semibold text-blue-700 hover:bg-blue-200 dark:bg-blue-900/60 dark:text-blue-200"
                                >
                                  + To
                                </button>
                                <button
                                  type="button"
                                  title="Add to 'CC' recipient list"
                                  onClick={() => {
                                    const em = contact.email.trim();
                                    if (!ccRecipients.includes(em)) {
                                      setCcRecipients(prev => [...prev, em]);
                                      toast.success(`Added ${contact.name} to CC`);
                                    }
                                  }}
                                  className="rounded bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-200 dark:bg-emerald-900/60 dark:text-emerald-200"
                                >
                                  + CC
                                </button>
                              </>
                            )}
                            {data?.whatsapp_ready && contact.mobile && contact.mobile !== '-' && (
                              <button
                                type="button"
                                title="Add this mobile to the WhatsApp send list"
                                onClick={() => {
                                  const n = cleanWaNumber(contact.mobile);
                                  if (n.length >= 11) {
                                    setSendWhatsApp(true);
                                    setWaNumbers((prev) => (prev.includes(n) ? prev : [...prev, n]));
                                    toast.success(`Added ${contact.name} to WhatsApp`);
                                  }
                                }}
                                className="rounded bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-200 dark:bg-emerald-900/60 dark:text-emerald-200"
                              >
                                + WA
                              </button>
                            )}
                            {contact.mobile && contact.mobile !== '-' && (
                              <button
                                type="button"
                                title={`Open WhatsApp chat with ${contact.name} (${contact.mobile})`}
                                onClick={() => {
                                  const num = contact.mobile.replace(/[^0-9]/g, '');
                                  const fullNum = num.length === 10 ? `91${num}` : num;
                                  const text = encodeURIComponent(
                                    `Hello ${contact.name}, Kailtech Test & Research Centre has completed your report against PO ${poNumber || '-'}. Copies dispatched to email. Thank you!`
                                  );
                                  window.open(`https://api.whatsapp.com/send?phone=${fullNum}&text=${text}`, '_blank');
                                }}
                                className="rounded bg-emerald-600 px-2 py-0.5 text-[11px] font-semibold text-white hover:bg-emerald-700 shadow-2xs"
                              >
                                WhatsApp
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

              </div>

              {/* Items & Certificate Table */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-bold text-gray-900 dark:text-white">
                    Enclosed {isTesting ? 'Reports' : 'Certificates'} ({selectedItemIds.length} of {data?.items?.length || 0} selected)
                  </h4>
                  <div className="flex items-center gap-2 text-xs">
                    <button
                      type="button"
                      onClick={() =>
                        setSelectedItemIds(
                          (data?.items || []).filter((i) => i.is_approved).map((i) => i.id)
                        )
                      }
                      className="text-blue-600 hover:underline"
                    >
                      Select All Approved
                    </button>
                    <span>·</span>
                    <button
                      type="button"
                      onClick={() => setSelectedItemIds([])}
                      className="text-gray-500 hover:underline"
                    >
                      Deselect All
                    </button>
                  </div>
                </div>

                <div className="max-h-56 overflow-y-auto border border-gray-200 dark:border-gray-700 rounded-xl">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-gray-50 dark:bg-gray-800 sticky top-0 text-gray-500 border-b border-gray-200 dark:border-gray-700">
                      <tr>
                        <th className="p-2.5 w-8 text-center"></th>
                        <th className="p-2.5">Cert / Report No</th>
                        <th className="p-2.5">Instrument / Item</th>
                        <th className="p-2.5">Serial No</th>
                        <th className="p-2.5">ULR No</th>
                        <th className="p-2.5">Tax Invoice</th>
                        <th className="p-2.5 text-right">PDF File</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                      {(data?.items || []).map((item) => (
                        <tr
                          key={item.id}
                          className={`${
                            !item.is_approved
                              ? 'opacity-50 bg-gray-50/50'
                              : selectedItemIds.includes(item.id)
                              ? 'bg-blue-50/30'
                              : ''
                          }`}
                        >
                          <td className="p-2.5 text-center">
                            <input
                              type="checkbox"
                              checked={selectedItemIds.includes(item.id)}
                              disabled={!item.is_approved}
                              onChange={() => toggleItem(item.id)}
                              className="rounded text-blue-600 focus:ring-0"
                            />
                          </td>
                          <td className="p-2.5 font-bold text-gray-900 dark:text-white">
                            {item.certificateno}
                            {item.inward_id && (
                              <span className="ml-1.5 inline-block px-1.5 py-0.5 rounded text-[10px] bg-indigo-100 text-indigo-800 font-semibold">
                                Inward {item.inward_id}
                              </span>
                            )}
                            {item.sent_on && (
                              <span className="ml-1.5 inline-block px-1.5 py-0.5 rounded text-[10px] bg-gray-200 text-gray-700 font-semibold">
                                Already sent {dmy(item.sent_on)}
                              </span>
                            )}
                            {!item.is_approved && (
                              <span className="ml-1.5 inline-block px-1.5 py-0.5 rounded text-[10px] bg-amber-100 text-amber-800 font-semibold">
                                Awaiting Approval / Signature
                              </span>
                            )}
                          </td>
                          <td className="p-2.5 text-gray-700 dark:text-gray-300">{item.name}</td>
                          <td className="p-2.5 text-gray-500">{item.serialno}</td>
                          <td className="p-2.5 font-mono text-[11px] text-gray-600">{item.ulrno}</td>
                          <td className="p-2.5">
                            {item.invoice_ok === undefined ? (
                              <span className="text-gray-400">-</span>
                            ) : isTesting ? (
                              item.invoice_ok ? (
                                <span className={includeInvoice ? "text-emerald-600 font-medium" : "text-gray-400 line-through"}>
                                  {item.invoice_no}
                                  {!includeInvoice && <span className="ml-1 text-[9px] no-underline font-normal text-gray-500">(Excluded)</span>}
                                </span>
                              ) : (
                                <span className={includeInvoice ? "text-red-500 font-semibold" : "text-gray-400 line-through"}>
                                  {includeInvoice ? "Not ready" : (item.invoice_no || "Excluded")}
                                </span>
                              )
                            ) : item.invoice_ok ? (
                              <label className="flex items-center gap-1.5 cursor-pointer select-none" title="Send this row's tax invoice with the e-mail">
                                <input
                                  type="checkbox"
                                  checked={invoiceItemIds.includes(item.id)}
                                  disabled={!item.is_approved || !selectedItemIds.includes(item.id)}
                                  onChange={() => toggleInvoiceRow(item.id)}
                                  className="rounded text-emerald-600 focus:ring-0"
                                />
                                <span className={invoiceItemIds.includes(item.id) && selectedItemIds.includes(item.id) ? "text-emerald-600 font-medium" : "text-gray-400 line-through"}>
                                  {item.invoice_no}
                                </span>
                              </label>
                            ) : (
                              <span className="text-amber-600 font-semibold" title={item.invoice_reason || ''}>
                                Not ready <span className="font-normal text-[9px] text-gray-500">(bill not sent for this row)</span>
                              </span>
                            )}
                          </td>
                          <td className="p-2.5 text-right">
                            {item.pdf_exists ? (
                              <span className="text-emerald-600 font-medium">
                                {item.file_size_formatted}
                              </span>
                            ) : (
                              <span className="text-red-500 font-semibold">Missing PDF</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {(data?.others || []).length > 0 && (
                <div className="space-y-1">
                  <h4 className="text-sm font-bold text-gray-900 dark:text-white">
                    Add certificates of other entries (same customer and reporting customer)
                  </h4>
                  <p className="text-[11px] text-gray-500">Ticked entries join the list above. Certificates already sent stay unticked.</p>
                  <div className="max-h-40 overflow-y-auto border border-gray-200 dark:border-gray-700 rounded-xl text-xs">
                    {data.others.map((o) => {
                      const unsent = o.items.filter((i) => !i.sent_on).length;
                      return (
                        <label key={o.inward_id} className="flex items-center gap-2 px-3 py-1.5 border-b border-gray-100 dark:border-gray-800 last:border-0 cursor-pointer">
                          <input type="checkbox" checked={addedInwards.includes(o.inward_id)} onChange={() => toggleInward(o)} className="rounded" />
                          <span className="font-semibold">Inward {o.inward_id}</span>
                          <span className="text-gray-500">{o.type}{o.date ? ` \u00b7 ${dmy(o.date)}` : ''}</span>
                          <span className="ml-auto text-gray-500">{unsent} not sent{o.items.length > unsent ? `, ${o.items.length - unsent} already sent` : ''}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Linked Tax Invoice Banner with Operator Check/Uncheck Option */}
              {data?.invoices?.length > 0 ? (
                <div
                  className={`p-3 rounded-xl border transition-colors flex items-center justify-between text-xs ${
                    includeInvoice
                      ? 'bg-emerald-50/70 dark:bg-emerald-950/25 border-emerald-300 dark:border-emerald-800 text-emerald-950 dark:text-emerald-200'
                      : 'bg-gray-100/90 dark:bg-gray-800/60 border-gray-300 dark:border-gray-700 text-gray-600 dark:text-gray-400'
                  }`}
                >
                  <label className="flex items-center gap-2.5 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={includeInvoice}
                      onChange={(e) => setIncludeInvoice(e.target.checked)}
                      className="rounded text-emerald-600 focus:ring-emerald-500 w-4 h-4 cursor-pointer"
                    />
                    <div>
                      <span className="font-bold">
                        {includeInvoice ? 'Include Linked Tax Invoice: ' : 'Tax Invoice Excluded: '}
                      </span>
                      <span className={includeInvoice ? 'font-medium' : 'line-through text-gray-500'}>
                        {data.invoices[0].invoiceno} (Dated: {data.invoices[0].date})
                      </span>
                      <span
                        className={`ml-2 px-1.5 py-0.5 text-[10px] rounded font-semibold ${
                          includeInvoice
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-300'
                            : 'bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-300'
                        }`}
                      >
                        {includeInvoice
                          ? isTesting
                            ? '✅ Will be attached'
                            : `✅ Will be attached for ${invoiceRowsOn.length} of ${selectedItemIds.length} selected certificate(s)`
                          : '⚠️ Reports Only (Bill will NOT be emailed)'}
                      </span>
                    </div>
                  </label>
                  <div className="font-bold text-sm text-right">
                    <div className={includeInvoice ? 'text-emerald-900 dark:text-emerald-100' : 'text-gray-400 line-through'}>
                      ₹ {Number(data.invoices[0].finaltotal).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                    </div>
                    {!includeInvoice && (
                      <div className="text-[10px] font-normal text-amber-600 dark:text-amber-400">
                        Bill unchecked by operator
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <div className="p-2.5 bg-gray-50 dark:bg-gray-800/40 border border-dashed border-gray-300 dark:border-gray-700 rounded-xl flex items-center justify-between text-xs text-gray-500">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold">Tax Invoice:</span>
                    <span>No tax invoice linked to this inward / TRF (Dispatching Reports Only)</span>
                  </div>
                </div>
              )}

              {/* Attachment Meter & Multi-Part Alert */}
              <div className="p-3 bg-gray-50 dark:bg-gray-800/40 rounded-xl border border-gray-200 dark:border-gray-700 flex items-center justify-between text-xs">
                <div>
                  <span className="text-gray-500 font-medium">Estimated Attachment Size: </span>
                  <span className="font-bold text-gray-900 dark:text-white">
                    {data?.summary?.total_formatted}
                  </span>
                  <span className="text-gray-400"> (Threshold: 18.0 MB safe limit)</span>
                </div>
                <div>
                  {data?.summary?.split_required ? (
                    <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-800 font-bold">
                      Multi-Part Auto-Split ({data.summary.parts_count} Emails)
                    </span>
                  ) : (
                    <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-semibold">
                      Single Consolidated Email
                    </span>
                  )}
                </div>
              </div>

              {/* Custom Note Option */}
              <div>
                <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">
                  Custom Closing Note for Client (Optional)
                </label>
                <textarea
                  value={customNote}
                  onChange={(e) => setCustomNote(e.target.value)}
                  rows={2}
                  className="w-full text-xs rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 p-2.5 outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="e.g. Kindly verify the test results. Hard copies are also dispatched via courier docket #..."
                />
              </div>

              {/* Unapproved items notice */}
              {(data?.items || []).some((it) => !it.is_approved) && (
                <div className="p-3.5 rounded-xl border border-amber-200 bg-amber-50 dark:bg-amber-950/20 dark:border-amber-800 text-xs text-amber-900 dark:text-amber-200">
                  <div className="font-bold flex items-center gap-1.5 mb-1">
                    Notice for Approvers:
                  </div>
                  <div className="text-[11px] text-amber-800 dark:text-amber-300">
                    Some items in this batch are still awaiting final HOD approval or digital signature. Only fully approved and signed reports can be selected for dispatch.
                  </div>
                </div>
              )}

              {/* Why the dispatch is stopped (certificates / invoices not ready) */}
              {(blockers.length > 0 || serverBlockers.length > 0) && (
                <div className="p-4 rounded-xl border-2 border-red-300 bg-red-50 dark:bg-red-950/30 dark:border-red-800 space-y-2">
                  <div className="text-xs font-bold text-red-800 dark:text-red-300">
                    Dispatch is stopped - no email will be sent until these are resolved:
                  </div>
                  <ul className="list-disc pl-5 space-y-1 text-[11px] text-red-900 dark:text-red-200">
                    {(blockers.length > 0 ? blockers : serverBlockers).map((b, i) => (
                      <li key={`${b.item_id}-${i}`}>
                        <strong>{b.certificate}</strong> ({b.name}): {b.reason}
                      </li>
                    ))}
                  </ul>
                  {blockers.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setSelectedItemIds(selectedItemIds.filter((id) => !problemItemIds.includes(id)))}
                      className="text-[11px] font-semibold text-red-700 underline"
                    >
                      Untick the certificates with problems and send the rest
                    </button>
                  )}
                </div>
              )}

              {/* Mandatory Approver Undertaking & Accountability Card */}
              <div className="p-4 rounded-xl border-2 border-indigo-200 dark:border-indigo-900 bg-indigo-50/70 dark:bg-indigo-950/30 space-y-3">
                <div className="flex items-center justify-between border-b border-indigo-100 dark:border-indigo-800 pb-2">
                  <div className="flex items-center gap-2">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-indigo-950 dark:text-indigo-200">
                      Authorized Approver Undertaking & Accountability
                    </h4>
                  </div>
                  <span className="text-[11px] font-semibold text-indigo-700 dark:text-indigo-300">
                    Logged Approver: {data?.approver_info?.name || 'Authorized Signatory'} ({data?.approver_info?.role || 'Quality In-Charge'})
                  </span>
                </div>

                <p className="text-[11px] text-indigo-900/80 dark:text-indigo-300">
                  By dispatching official laboratory certificates and billing records, you confirm that you have conducted thorough quality checks and assume sole responsibility for this release:
                </p>

                <div className="space-y-2 pt-1">
                  <label className="flex items-start gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={confirmChecklist}
                      onChange={(e) => setConfirmChecklist(e.target.checked)}
                      className="mt-0.5 rounded text-indigo-600 focus:ring-0"
                    />
                    <span className="text-xs text-gray-800 dark:text-gray-200 font-medium">
                      I have thoroughly verified all certificate contents, report attachments{includeInvoice ? ', linked Tax Invoice details,' : ''} and client P.O. references.
                    </span>
                  </label>

                  <label className="flex items-start gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={confirmResponsibility}
                      onChange={(e) => setConfirmResponsibility(e.target.checked)}
                      className="mt-0.5 rounded text-indigo-600 focus:ring-0"
                    />
                    <span className="text-xs text-gray-800 dark:text-gray-200 font-medium">
                      {(data?.test_mode || testMode)
                        ? (parseTestRecipients(testRecipientEmail).some((a) => /@gmail\.com$/i.test(a))
                          ? `I understand this is a test and no email is sent to the customer. I am sending these certificates to the personal Gmail address ${parseTestRecipients(testRecipientEmail).filter((a) => /@gmail\.com$/i.test(a)).join(', ')} and accept full responsibility for this release.`
                          : "I understand this is a test and no email is sent to the customer.")
                        : "I accept full authorization and sole responsibility for releasing and transmitting these official documents to the client."}
                    </span>
                  </label>

                  {(data?.test_mode || testMode) && (
                    <label className="flex items-start gap-2.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={confirmTestResponsibility}
                        onChange={(e) => setConfirmTestResponsibility(e.target.checked)}
                        className="mt-0.5 rounded text-indigo-600 focus:ring-0"
                      />
                      <span className="text-xs text-gray-800 dark:text-gray-200 font-medium">
                        During testing, I (the approver / tester) am solely responsible for the emails and documents received at the address(es) I entered above.
                      </span>
                    </label>
                  )}
                </div>
              </div>

              {/* Immediate send override checkbox */}
              <div className="flex items-center gap-2 pt-2">
                <input
                  type="checkbox"
                  id="skipUndo"
                  checked={skipUndoBuffer}
                  onChange={(e) => setSkipUndoBuffer(e.target.checked)}
                  className="rounded text-blue-600 focus:ring-0"
                />
                <label htmlFor="skipUndo" className="text-xs text-gray-600 dark:text-gray-400">
                  Skip 15-minute undo hold buffer (Dispatch immediately without delay)
                </label>
              </div>
            </>
          )}
        </div>

        {/* Modal Footer (Hidden during feedback submission) */}
        {!showFeedbackCard && (
          <div className="px-6 py-4 border-t border-gray-100 dark:border-gray-800 flex items-center justify-between bg-gray-50 dark:bg-gray-800/40 rounded-b-2xl">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700 rounded-lg transition-colors"
            >
              Close
            </button>

            <div className="flex flex-col items-end gap-1.5">
              {(!allConfirmed || selectedItemIds.length === 0) && (
                <div className="text-[11px] text-amber-700 dark:text-amber-400 text-right font-medium max-w-sm">
                  {selectedItemIds.length === 0
                    ? 'Please tick at least one approved report/certificate above.'
                    : blockers.length > 0
                    ? 'Dispatch stopped: please resolve the issues shown in red above.'
                    : !confirmChecklist || !confirmResponsibility || (!confirmTestResponsibility && (data?.test_mode || testMode))
                    ? 'Please tick all confirmation declaration checkboxes above to enable Send.'
                    : ''}
                </div>
              )}
              <button
                type="button"
                disabled={loading || isSubmitting || selectedItemIds.length === 0 || !allConfirmed}
                onClick={handleQueueDispatch}
                className={`px-5 py-2.5 text-xs font-bold text-black rounded-lg shadow-lg flex items-center gap-2 transition-all ${
                  loading || isSubmitting || selectedItemIds.length === 0 || !allConfirmed
                    ? 'bg-gray-300 text-gray-800 cursor-not-allowed'
                    : 'bg-blue-300 border border-blue-500 hover:bg-blue-400 active:scale-95'
                }`}
              >
                <span>
                  {isSubmitting
                    ? 'Processing...'
                    : !allConfirmed
                    ? 'Confirm Undertaking to Dispatch'
                    : skipUndoBuffer
                    ? ((data?.test_mode || testMode) ? 'Send Test Dispatch Immediately' : 'Send to Client Immediately')
                    : ((data?.test_mode || testMode) ? 'Schedule Test Dispatch (15-Min Hold)' : 'Schedule Dispatch (15-Min Safety Hold)')}
                </span>
              </button>
              {(data?.test_mode || testMode) && (
                <p className="text-[11px] text-amber-700 dark:text-amber-400 max-w-sm text-right font-medium">
                  Test dispatch: this will email the selected certificates and invoice to the internal test address(es) only. The customer will NOT receive it. Do not tell the customer it has been sent.
                </p>
              )}
            </div>
          </div>
        )}
      </div>
    </div>,
    document.body
  );
}
