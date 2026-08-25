import React from "react";
import "./WorkOrderPrint.scss";

const WorkOrderPrint = ({ workOrder }) => {
    if (!workOrder) return null;

    const {
        workOrderNumber,
        workOrderDate,
        poNumber,
        poDate,
        receiver,
        consignee,
        items,
        subtotal,
        packingCharges,
        freightCharges,
        inspectionCharges,
        taxableAmount,
        cgst,
        sgst,
        igst,
        total,
        taxSlab
    } = workOrder;

    // Calculate total from stock and to manufacture
    const totalFromStock = items?.reduce((sum, item) => sum + (item.fromProducedStock || 0), 0) || 0;
    const totalToManufacture = items?.reduce((sum, item) => sum + ((item.quantity || 0) - (item.fromProducedStock || 0)), 0) || 0;

    // Function to combine address lines
    const getFullAddress = (data) => {
        if (!data) return '';

        let fullAddress = data.address || '';

        if (data.address2 && data.address2.trim() !== '') {
            fullAddress = fullAddress ? `${fullAddress}, ${data.address2}` : data.address2;
        }

        if (data.city && data.city.trim() !== '') {
            fullAddress = fullAddress ? `${fullAddress}, ${data.city}` : data.city;
        }
        if (data.pincode && data.pincode.trim() !== '') {
            fullAddress = fullAddress ? `${fullAddress} - ${data.pincode}` : data.pincode;
        }

        return fullAddress;
    };

    // Calculate tax rates
    const isIntraState = receiver?.gstin?.startsWith("24");
    const taxRate = taxSlab || 18;
    const cgstRate = isIntraState ? taxRate / 2 : 0;
    const sgstRate = isIntraState ? taxRate / 2 : 0;
    const igstRate = !isIntraState ? taxRate : 0;

    return (
        <div id="workorder-pdf">
            <div className="main-content">
                <div className="header">
                    <div className="header-left">
                        <p><strong>GSTIN:</strong> 24AAAFF2996A1ZS</p>
                    </div>
                    <div className="header-middle">
                        <h2>WORK ORDER</h2>
                    </div>
                    <div className="header-right">
                        <table className="header-info">
                            <tbody>
                                <tr>
                                    <td>WO No:</td>
                                    <td>{workOrderNumber}</td>
                                </tr>
                                <tr>
                                    <td>Date:</td>
                                    <td>{workOrderDate}</td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                </div>

                {/* Party Section - Billed To and Shipped To in same row */}
                <div className="party-section">
                    <div className="party-card">
                        <h3>Billed To:</h3>
                        <p><strong>{receiver?.name}</strong></p>
                        <p>{getFullAddress(receiver)}</p>
                        {receiver?.gstin && <p>GSTIN: {receiver.gstin}</p>}
                        {receiver?.contact && <p>Contact: {receiver.contact}</p>}
                        {receiver?.email && <p>Email: {receiver.email}</p>}
                    </div>

                    {consignee && (consignee.name || consignee.address) && (
                        <div className="party-card">
                            <h3>Shipped To:</h3>
                            <p><strong>{consignee.name || '-'}</strong></p>
                            <p>{getFullAddress(consignee)}</p>
                            {consignee.gstin && <p>GSTIN: {consignee.gstin}</p>}
                            {consignee.contact && <p>Contact: {consignee.contact}</p>}
                            {consignee.email && <p>Email: {consignee.email}</p>}
                        </div>
                    )}
                </div>

                {poNumber && (
                    <div className="po-info">
                        <p><strong>PO Number:</strong> {poNumber}</p>
                        {poDate && <p><strong>PO Date:</strong> {poDate}</p>}
                    </div>
                )}

                <div className="items-container">
                    <table className="items-table">
                        <colgroup>
                            <col style={{ width: "5%" }} />
                            <col style={{ width: "20%" }} />
                            <col style={{ width: "25%" }} />
                            <col style={{ width: "10%" }} />
                            <col style={{ width: "10%" }} />
                            <col style={{ width: "10%" }} />
                            <col style={{ width: "10%" }} />
                        </colgroup>
                        <thead>
                            <tr>
                                <th>#</th>
                                <th>Name</th>
                                <th>Description</th>
                                <th>HSN</th>
                                <th>Qty</th>
                                <th>Rate</th>
                                <th>Amount</th>
                            </tr>
                        </thead>
                        <tbody>
                            {items?.map((item, index) => (
                                <tr key={index}>
                                    <td>{index + 1}</td>
                                    <td>{item.name}</td>
                                    <td>{item.description || '-'}</td>
                                    <td>{item.hsn || '-'}</td>
                                    <td>{item.quantity} {item.units || ''}</td>
                                    <td>₹{item.unitPrice?.toFixed(2)}</td>
                                    <td>₹{(item.quantity * item.unitPrice)?.toFixed(2)}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>

                <div className="summary-section">
                    <div className="amount-details">
                        <table>
                            <tbody>
                                <tr>
                                    <td>Subtotal:</td>
                                    <td>₹{subtotal?.toFixed(2)}</td>
                                </tr>
                                {packingCharges > 0 && (
                                    <tr>
                                        <td>Packing Charges:</td>
                                        <td>₹{packingCharges?.toFixed(2)}</td>
                                    </tr>
                                )}
                                {freightCharges > 0 && (
                                    <tr>
                                        <td>Freight Charges:</td>
                                        <td>₹{freightCharges?.toFixed(2)}</td>
                                    </tr>
                                )}
                                {inspectionCharges > 0 && (
                                    <tr>
                                        <td>Inspection Charges:</td>
                                        <td>₹{inspectionCharges?.toFixed(2)}</td>
                                    </tr>
                                )}
                                {cgst > 0 && (
                                    <tr>
                                        <td>CGST ({cgstRate}%):</td>
                                        <td>₹{cgst?.toFixed(2)}</td>
                                    </tr>
                                )}
                                {sgst > 0 && (
                                    <tr>
                                        <td>SGST ({sgstRate}%):</td>
                                        <td>₹{sgst?.toFixed(2)}</td>
                                    </tr>
                                )}
                                {igst > 0 && (
                                    <tr>
                                        <td>IGST ({igstRate}%):</td>
                                        <td>₹{igst?.toFixed(2)}</td>
                                    </tr>
                                )}
                                <tr className="total-row">
                                    <td><strong>Total:</strong></td>
                                    <td><strong>₹{total?.toFixed(2)}</strong></td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                </div>

                <div className="terms-section">
                    <h4>Terms & Conditions</h4>
                    <ul>
                        <li>Payment due within 15 days from date of invoice</li>
                        <li>Interest @18% p.a. will be charged on overdue payments</li>
                    </ul>
                </div>

                {/* ============================================ */}
                {/* NOTE SECTION - Box style with background */}
                {/* ============================================ */}
                {totalFromStock > 0 && (
                    <div className="note-section">
                        <p>
                            <strong>Note:</strong> This work order has used <strong>{totalFromStock} quantity from produced stock</strong>.
                            {totalToManufacture > 0 && (
                                <> Remaining <strong>{totalToManufacture} quantity</strong> to be manufactured.</>
                            )}
                        </p>
                        {/* Per-item breakdown */}
                        {items?.some(item => (item.fromProducedStock || 0) > 0) && (
                            <ul>
                                {items.map((item, idx) => {
                                    const fromStock = item.fromProducedStock || 0;
                                    if (fromStock > 0) {
                                        return (
                                            <li key={idx}>
                                                <strong>{item.name}</strong> : {fromStock} {item.units} from stock | {(item.quantity || 0) - fromStock} {item.units} to manufacture
                                            </li>
                                        );
                                    }
                                    return null;
                                })}
                            </ul>
                        )}
                    </div>
                )}

                <div className="signature-section">
                    <div className="signature-box">
                        <p>For Ferro Tube And Forge Industry</p>
                        <div className="signature-line"></div>
                        <p>Authorized Signatory</p>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default WorkOrderPrint;