import { useState, useEffect, useCallback } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import axios from "utils/axios";
import { toast } from "react-hot-toast";
import dayjs from "dayjs";
import { Page } from "components/shared/Page";
import { Button } from "components/ui";
import appLogo from "assets/logo.png";
import { IMAGE_HOST_API } from "configs/auth.config";

const getLogoUrl = (logoPath) => {
  if (!logoPath) return appLogo;
  if (logoPath.startsWith("http://") || logoPath.startsWith("https://")) {
    return logoPath.replace(/https?:\/\/lims?\.kailtech\.in/i, IMAGE_HOST_API);
  }
  return `${IMAGE_HOST_API}/${logoPath.replace(/^\//, "")}`;
};

export default function ViewDinForm() {
  const [searchParams] = useSearchParams();
  const id = searchParams.get("hakuna");
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [dinDetails, setDinDetails] = useState(null);
  const [items, setItems] = useState([]);
  const [companyInfo, setCompanyInfo] = useState(null);

  const fetchInitialData = useCallback(async () => {
    try {
      setLoading(true);
      const [reportRes, companyRes] = await Promise.all([
        axios.get(`inventory/get-din-report/${id}`),
        axios.get("get-company-info").catch(() => ({ data: { status: false, data: null } }))
      ]);

      if (reportRes.data.status && reportRes.data.data) {
        const details = reportRes.data.data.dispatch_details || reportRes.data.data.din_details;
        
        if (!details) {
          toast.error("Failed to load DIN details.");
          setLoading(false);
          return;
        }

        // Map new API fields to match expected keys
        details.gstno = details.gst_no || details.gstno;
        details.concern_designation = details.concern_person_designation || details.concern_designation;
        details.concern_email = details.concern_person_email || details.concern_email;
        details.concern_mobile = details.concern_person_phone || details.concern_mobile;
        details.purpose_name = details.dispatch_purpose || details.purpose_name;
        details.dispatch_contact_details = details.courier_no || details.dispatch_contact_details;

        const approval = reportRes.data.data.approval_info;
        if (approval) {
          // Map approval info back into details to keep signature logic intact
          details.approved_by = approval.approved_by_name;
          details.approved_on = approval.approved_on;
        }

        // Fetch full customer address if it is just an ID
        if (details.customer_address && /^\\d+$/.test(details.customer_address)) {
          try {
            const addrRes = await axios.get(`inventory/get-customer-address-details/${details.customer_address}`);
            if (addrRes.data?.status && addrRes.data?.data?.addresses?.length > 0) {
              details.customer_address = addrRes.data.data.addresses[0].full_address;
            }
          } catch (e) {
            console.error("Failed to fetch full customer address", e);
          }
        }

        setDinDetails(details);

        if (reportRes.data.data.items) {
          const mappedItems = reportRes.data.data.items.map(item => ({
            ...item,
            item_name: item.instrument_name || item.name || item.item_name
          }));
          setItems(mappedItems);
        }

      } else {
        toast.error("Failed to load DIN details.");
      }

      if (companyRes.data.status && companyRes.data.data) {
        setCompanyInfo(companyRes.data.data);
      }
    } catch (err) {
      console.error("Error fetching data:", err);
      toast.error("An error occurred while loading data.");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    if (id) fetchInitialData();
  }, [id, fetchInitialData]);

  if (loading) {
    return (
      <Page title="View DIN Form">
        <div className="flex h-64 items-center justify-center">
          <span className="text-gray-500">Loading Challan...</span>
        </div>
      </Page>
    );
  }

  if (!dinDetails) {
    return (
      <Page title="View DIN Form">
        <div className="p-5 text-center text-red-500">DIN Not Found</div>
      </Page>
    );
  }

  const statusInt = parseInt(dinDetails.status);

  // Logic gates matching PHP
  const isStandardTable = dinDetails.is_standard_format;

  let watermarkText = "";
  if (statusInt === 99) watermarkText = "REJECTED";
  else if ([-2, -1, 0].includes(statusInt)) watermarkText = "DRAFT";

  // Helpers to parse date safely
  const safeDate = (dateStr) => {
    if (!dateStr) return "";
    // The API already sends dd/mm/yyyy; dayjs() would read it as mm/dd/yyyy (03/12 -> 12/03).
    if (typeof dateStr === "string" && dateStr.includes("/")) return dateStr;
    const parsed = dayjs(dateStr);
    if (parsed.isValid()) {
      return parsed.format("DD/MM/YYYY");
    }
    return dateStr;
  };

  return (
    <Page title="View DIN Form">
      <style>
        {`
          @media print {
            .app-header,
            .sidebar-panel,
            .prime-panel,
            .sidebar-toggle-btn,
            .no-print {
              display: none !important;
            }

            body {
              margin: 0 !important;
              padding: 0 !important;
              background: #fff !important;
              -webkit-print-color-adjust: exact;
              print-color-adjust: exact;
            }

            main,
            .main-content,
            [data-layout="sideblock"] main,
            [data-layout="main-layout"] main {
              display: block !important;
              width: 100% !important;
              margin: 0 !important;
              padding: 0 !important;
            }

            .din-print-page,
            #printable-challan {
              width: 100% !important;
              max-width: none !important;
              margin: 0 !important;
              padding: 0 !important;
              border: 0 !important;
              box-shadow: none !important;
              background: #fff !important;
            }
          }
        `}
      </style>

      <div className="din-print-page p-4 sm:p-5 flex flex-col gap-6 relative min-h-screen bg-white">

        {/* Print Header Controls (Hidden during print) */}
        <div className="no-print print:hidden flex justify-between items-center mb-4">
          <Button onClick={() => navigate(-1)} color="info" size="sm">
            {"<< Back"}
          </Button>
          <Button color="success" size="lg" onClick={() => window.print()} className="font-bold shadow-md">
            Download Dispatch Report
          </Button>
        </div>

        {/* Printable Area */}
        <div className="print:p-0 p-8 border border-gray-200 shadow-sm relative mx-auto w-full max-w-5xl bg-white text-black" id="printable-challan">

          {/* Watermark */}
          {watermarkText && (
            <div className="absolute inset-0 flex items-center justify-center z-[50] pointer-events-none overflow-hidden opacity-10">
              <span className="text-9xl font-black text-gray-800 -rotate-45 tracking-widest uppercase p-8">
                {watermarkText}
              </span>
            </div>
          )}

          <div className="relative z-10">
            {/* Challan Title */}
            <h2 className="text-sm font-semibold text-gray-900 uppercase mb-2 text-left tracking-wide">
              {(dinDetails.challan_title || dinDetails.basis + " CHALLAN")}
            </h2>

            {/* Header / Kailtech Info */}
            <div className="flex justify-between items-start border-b-2 border-black pb-4 mb-6 text-sm">
              {/* Logo */}
              <div className="w-48 shrink-0">
                <img
                  src={getLogoUrl(companyInfo?.branding?.logo)}
                  alt="Company Logo"
                  className="w-40 object-contain"
                  onError={(e) => {
                    e.target.onerror = null;
                    e.target.src = appLogo;
                  }}
                />
              </div>

              {/* Center Company Info */}
              <div className="flex-1 text-center px-4">
                <h1 className="text-xl font-bold mb-1">
                  {companyInfo?.company?.name || "Kailtech Test And Research Centre Pvt. Ltd."}
                </h1>
                <p className="text-xs text-gray-800 mb-0.5">
                  {companyInfo?.address?.full_address}
                </p>
                <p className="text-xs text-gray-800 mb-0.5">
                  {companyInfo?.contact?.phone}
                </p>
                <p className="text-xs text-gray-800">
                  Email: {companyInfo?.contact?.email} , Web: {companyInfo?.contact?.website}
                </p>
              </div>

              {/* Right Challan Info */}
              <div className="w-48 shrink-0 text-right text-xs">
                <div>{companyInfo?.company?.gst_no}</div>
                <div>Challan no. {dinDetails.challan_no}</div>
              </div>
            </div>

            {/* Core Dispatch Details Grid */}
            <div className="grid grid-cols-2 gap-x-8 gap-y-4 mb-8 text-sm">
              <div className="flex">
                <span className="font-bold w-40 shrink-0">Customer:</span>
                <span>{dinDetails.customer_name}</span>
              </div>
              <div className="flex">
                <span className="font-bold w-40 shrink-0">Customer Address:</span>
                <span>{dinDetails.customer_address}<br />{dinDetails.gstno}</span>
              </div>

              <div className="flex">
                <span className="font-bold w-40 shrink-0">Concern Person name:</span>
                <span>{dinDetails.concern_person}</span>
              </div>
              <div className="flex">
                <span className="font-bold w-40 shrink-0">Concern Person Designation:</span>
                <span>{dinDetails.concern_designation}</span>
              </div>

              <div className="flex">
                <span className="font-bold w-40 shrink-0">Concern person email:</span>
                <span className="flex-1 min-w-0">
                  {dinDetails.concern_email
                    ? (() => {
                        const emails = dinDetails.concern_email
                          .split(",")
                          .map((email) => email.trim())
                          .filter(Boolean);
                        return emails.map((email, idx) => (
                          <div key={idx} className="break-all">
                            {email}
                            {idx < emails.length - 1 ? "," : ""}
                          </div>
                        ));
                      })()
                    : "-"}
                </span>
              </div>
              <div className="flex">
                <span className="font-bold w-40 shrink-0">Concern person mobile:</span>
                <span>{dinDetails.concern_mobile || "-"}</span>
              </div>

              <div className="flex">
                <span className="font-bold w-40 shrink-0">Dispatch Purpose:</span>
                <span>{dinDetails.purpose_name}</span>
              </div>
              <div className="flex">
                <span className="font-bold w-40 shrink-0">Responsible person:</span>
                <span>{dinDetails.responsible_person}</span>
              </div>

              <div className="flex">
                <span className="font-bold w-40 shrink-0">Dispatch Date:</span>
                <span>{safeDate(dinDetails.dispatch_date)}</span>
              </div>
              <div className="flex">
                <span className="font-bold w-40 shrink-0">Dispatch Through:</span>
                <span>
                  {dinDetails.dispatch_through} {dinDetails.dispatch_contact_details?.trim() ? `(${dinDetails.dispatch_contact_details.trim()})` : ""}
                </span>
              </div>

              <div className="flex">
                <span className="font-bold w-40 shrink-0">Dispatch Detail:</span>
                <span>{dinDetails.dispatch_detail}</span>
              </div>
              <div className="flex">
                <span className="font-bold w-40 shrink-0">Dispatched By:</span>
                <span>{dinDetails.dispatched_by}</span>
              </div>
            </div>

            {/* Conditional Tables based on Purpose */}
            <div className="mb-8">
              {isStandardTable ? (
                <table className="w-full border-collapse border border-gray-300 text-sm text-left">
                  <thead>
                    <tr className="bg-gray-100 print:bg-transparent">
                      <th className="border border-gray-300 p-2">Sr No</th>
                      <th className="border border-gray-300 p-2">Serial Number</th>
                      <th className="border border-gray-300 p-2">Name Of The Item And Spares</th>
                      <th className="border border-gray-300 p-2">Description</th>
                      <th className="border border-gray-300 p-2">Remark</th>
                      <th className="border border-gray-300 p-2">Quantity</th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((item, index) => (
                      <tr key={index}>
                        <td className="border border-gray-300 p-2">{index + 1}</td>
                        <td className="border border-gray-300 p-2">{item.serial_number || item.serialno || item.serial_no || "-"}</td>
                        <td className="border border-gray-300 p-2">{item.instrument_name || item.name || item.item_name || "-"}</td>
                        <td className="border border-gray-300 p-2">{item.description || "-"}</td>
                        <td className="border border-gray-300 p-2">{item.remark || "-"}</td>
                        <td className="border border-gray-300 p-2">{item.quantity ?? item.qty}</td>
                      </tr>
                    ))}
                    <tr>
                      <td colSpan={5} className="border border-gray-300 p-2 font-bold text-right">Total</td>
                      <td className="border border-gray-300 p-2 font-bold">
                        {items.reduce((sum, item) => sum + (Number(item.quantity ?? item.qty) || 0), 0)}
                      </td>
                    </tr>
                  </tbody>
                </table>
              ) : (
                <table className="w-full border-collapse border border-gray-300 text-sm text-left">
                  <thead>
                    <tr className="bg-gray-100 print:bg-transparent">
                      <th className="border border-gray-300 p-2">S.no</th>
                      <th className="border border-gray-300 p-2">Name of item</th>
                      <th className="border border-gray-300 p-2">Description of item in courier</th>
                      <th className="border border-gray-300 p-2">Items Attached</th>
                      <th className="border border-gray-300 p-2">Remark</th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((item, index) => (
                      <tr key={index}>
                        <td className="border border-gray-300 p-2">{index + 1}</td>
                        <td className="border border-gray-300 p-2">{item.item_name}</td>
                        <td className="border border-gray-300 p-2">{item.description}</td>
                        <td className="border border-gray-300 p-2">{item.items_attached}</td>
                        <td className="border border-gray-300 p-2">{item.remark}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            {/* Remarks and Signatures */}
            <div className="text-sm">
              {dinDetails.remark && (
                <div className="mb-8">
                  <span className="font-bold">Remark:</span> {dinDetails.remark}
                </div>
              )}

              <div className="mt-12 text-left">
                <p className="font-bold mb-8">Regards<br />For {companyInfo?.company?.name || "KAILTECH TEST & RESEARCH CENTRE PVT. LTD."}</p>
                {statusInt === 1 && (dinDetails.approved_by || dinDetails.approved_on) && (
                  <div className="mb-4">
                    {/* If approved_on is a URL, render it as an image (Digital Signature) */}
                    {dinDetails.approved_on && dinDetails.approved_on.startsWith("http") ? (
                      <img src={dinDetails.approved_on} alt="Digital Signature" className="h-20 object-contain" />
                    ) : (
                      <div className="text-xs italic text-gray-600 border border-gray-300 inline-block p-2 rounded">
                        Electronically signed by<br />
                        {dinDetails.approved_by}<br />
                        Date: {safeDate(dinDetails.approved_on)}
                      </div>
                    )}
                  </div>
                )}
                <p className="font-bold border-t border-black inline-block pt-1">Authorised Signatory</p>
              </div>
            </div>

          </div>
        </div>

      </div>
    </Page>
  );
}
