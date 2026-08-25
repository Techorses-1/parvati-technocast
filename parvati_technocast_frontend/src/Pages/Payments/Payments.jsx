import React, { useState, useEffect } from 'react';
import { FaEdit, FaSave, FaTimes, FaReceipt, FaSync, FaHistory, FaBox, FaInfoCircle } from 'react-icons/fa';
import { toast, ToastContainer } from 'react-toastify';
import axios from 'axios';
import Navbar from '../../Components/Sidebar/Navbar';
import './Payments.scss';

const Payments = () => {
  const [activeTab, setActiveTab] = useState('purchase');
  const [purchasePayments, setPurchasePayments] = useState([]);
  const [salesPayments, setSalesPayments] = useState([]);
  const [editingPayment, setEditingPayment] = useState(null);
  const [expandedPayment, setExpandedPayment] = useState(null);
  const [loading, setLoading] = useState({ purchase: false, sales: false });

  useEffect(() => {
    if (activeTab === 'purchase') {
      fetchPurchasePayments();
    } else {
      fetchSalesPayments();
    }
  }, [activeTab]);

  const fetchPurchasePayments = async () => {
    setLoading(prev => ({ ...prev, purchase: true }));
    try {
      // ✅ Get all payments (1 per GRN)
      const res = await axios.get(`${import.meta.env.VITE_API_URL}/payments/purchase-payments`);
      setPurchasePayments(res.data.data || []);
    } catch (error) {
      console.error('Error fetching purchase payments:', error);
      toast.error('Failed to load purchase payments');
    } finally {
      setLoading(prev => ({ ...prev, purchase: false }));
    }
  };

  const fetchSalesPayments = async () => {
    setLoading(prev => ({ ...prev, sales: true }));
    try {
      const res = await axios.get(`${import.meta.env.VITE_API_URL}/payments/sales-payments`);
      setSalesPayments(res.data.data || []);
    } catch (error) {
      console.error('Error fetching sales payments:', error);
      toast.error('Failed to load sales payments');
    } finally {
      setLoading(prev => ({ ...prev, sales: false }));
    }
  };

  // ✅ UPDATED: Add manual payment to SPECIFIC GRN
  const handleAddPaymentRequest = async (grnNumber, paymentData, type) => {
    try {
      // ✅ Use GRN-based endpoint
      const endpoint = type === 'purchase'
        ? `${import.meta.env.VITE_API_URL}/grn/add-manual-payment/${grnNumber}`
        : `${import.meta.env.VITE_API_URL}/payments/add-sales-payment/${grnNumber}`;

      const res = await axios.put(endpoint, paymentData);

      if (res.data.success) {
        if (type === 'purchase') {
          // ✅ Update the specific payment in the list
          setPurchasePayments(prev => prev.map(p =>
            p.grnNumber === grnNumber ? res.data.data : p
          ));
        } else {
          setSalesPayments(prev => prev.map(p =>
            p.invoiceNumber === grnNumber ? res.data.data : p
          ));
        }
        setEditingPayment(null);
        toast.success('Payment added successfully!');
      }
    } catch (error) {
      console.error('Error adding payment:', error);
      if (error.response?.data?.message) {
        toast.error(error.response.data.message);
      } else {
        toast.error('Error adding payment');
      }
    }
  };

  // ✅ UPDATED: Fetch payment details by GRN
  const fetchPaymentDetails = async (grnNumber, type) => {
    try {
      // ✅ Use GRN-based endpoint
      const endpoint = type === 'purchase'
        ? `${import.meta.env.VITE_API_URL}/payments/payment-details/${grnNumber}`
        : `${import.meta.env.VITE_API_URL}/payments/sales-payment-details/${grnNumber}`;

      const res = await axios.get(endpoint);
      return res.data.data;
    } catch (error) {
      console.error('Error fetching payment details:', error);
      toast.error('Error fetching payment details');
      return null;
    }
  };

  // ✅ UPDATED: Toggle payment history using GRN
  const togglePaymentHistory = async (grnNumber, type) => {
    if (expandedPayment === `${type}-${grnNumber}`) {
      setExpandedPayment(null);
    } else {
      const details = await fetchPaymentDetails(grnNumber, type);
      if (details) {
        setExpandedPayment(`${type}-${grnNumber}`);
      }
    }
  };

  const PaymentRow = ({ payment, type }) => {
    const [addPaymentData, setAddPaymentData] = useState({
      amount: '',
      paymentDate: new Date().toISOString().split('T')[0],
      paymentMethod: '',
      notes: ''
    });

    // ✅ Use grnNumber as identifier (NOT poNumber)
    const identifier = payment.grnNumber || (type === 'purchase' ? payment.poNumber : payment.invoiceNumber);
    const isEditing = editingPayment === `${type}-${identifier}`;
    const isExpanded = expandedPayment === `${type}-${identifier}`;

    const handleAddPayment = () => {
      if (!addPaymentData.amount || !addPaymentData.paymentDate || !addPaymentData.paymentMethod) {
        toast.error('Please fill all required fields');
        return;
      }

      const amount = parseFloat(addPaymentData.amount);
      if (isNaN(amount) || amount <= 0) {
        toast.error('Please enter a valid amount');
        return;
      }

      if (amount > payment.remainingAmount) {
        toast.error(`Amount cannot exceed remaining balance of ₹${payment.remainingAmount}`);
        return;
      }

      // ✅ Send GRN Number as identifier
      handleAddPaymentRequest(identifier, {
        ...addPaymentData,
        amount: amount
      }, type);

      setAddPaymentData({
        amount: '',
        paymentDate: new Date().toISOString().split('T')[0],
        paymentMethod: '',
        notes: ''
      });
    };

    const handleCancel = () => {
      setEditingPayment(null);
      setAddPaymentData({
        amount: '',
        paymentDate: new Date().toISOString().split('T')[0],
        paymentMethod: '',
        notes: ''
      });
    };

    const handleAmountChange = (e) => {
      const value = e.target.value;

      if (value === '' || /^\d*\.?\d*$/.test(value)) {
        const numValue = parseFloat(value);

        if (numValue > payment.remainingAmount) {
          setAddPaymentData(prev => ({
            ...prev,
            amount: payment.remainingAmount.toString()
          }));
          toast.info(`Amount set to maximum: ₹${payment.remainingAmount}`);
        } else {
          setAddPaymentData(prev => ({
            ...prev,
            amount: value
          }));
        }
      }
    };

    // ✅ Check if this payment has GRN history
    const hasGRNHistory = payment.paymentHistory && payment.paymentHistory.length > 0;

    return (
      <>
        <tr className="payment-row">
          <td className="document-number">
            {payment.grnNumber || payment.poNumber || payment.invoiceNumber}
          </td>
          <td className="company-name">{payment.companyName}</td>
          <td className="contact-name">
            {type === 'purchase' ? payment.vendorName : payment.customerName}
          </td>
          <td className="amount order-amount">₹{payment.orderAmount?.toFixed(2)}</td>
          <td className="amount paid-amount">₹{payment.paidAmount?.toFixed(2)}</td>
          <td className="amount remaining-amount">₹{payment.remainingAmount?.toFixed(2)}</td>
          <td>
            <span className={`payment-status ${payment.paymentStatus?.replace(' ', '-').toLowerCase()}`}>
              {payment.paymentStatus}
            </span>
            {payment.grnNumber && (
              <span className="grn-badge" title="GRN Based Payment">
                <FaBox /> GRN
              </span>
            )}
          </td>
          <td className="action-buttons">
            <button
              onClick={() => togglePaymentHistory(identifier, type)}
              className="btn btn-history"
            >
              <FaHistory /> {isExpanded ? 'Hide' : 'History'}
            </button>

            {payment.remainingAmount > 0 ? (
              <button
                onClick={() => setEditingPayment(isEditing ? null : `${type}-${identifier}`)}
                className="btn btn-edit"
              >
                <FaEdit /> {isEditing ? 'Cancel' : 'Add Payment'}
              </button>
            ) : (
              <button
                className="btn btn-disabled"
                disabled
                title="Payment completed"
              >
                <FaEdit /> Full Paid
              </button>
            )}
          </td>
        </tr>

        {/* Add Payment Form */}
        {isEditing && (
          <tr className="add-payment-row">
            <td colSpan="8">
              <div className="add-payment-form">
                <h4>Add New Payment</h4>

                <div className="form-fields">
                  <div className="field-group">
                    <label>Amount *</label>
                    <input
                      type="number"
                      value={addPaymentData.amount}
                      onChange={handleAmountChange}
                      min="0"
                      max={payment.remainingAmount}
                      step="0.01"
                      placeholder={`Max: ₹${payment.remainingAmount}`}
                      className="edit-input"
                    />
                  </div>
                  <div className="field-group">
                    <label>Payment Date *</label>
                    <input
                      type="date"
                      value={addPaymentData.paymentDate}
                      onChange={(e) => setAddPaymentData(prev => ({ ...prev, paymentDate: e.target.value }))}
                      className="edit-input"
                    />
                  </div>
                  <div className="field-group">
                    <label>Payment Method *</label>
                    <select
                      value={addPaymentData.paymentMethod}
                      onChange={(e) => setAddPaymentData(prev => ({ ...prev, paymentMethod: e.target.value }))}
                      className="edit-input"
                    >
                      <option value="">Select Method</option>
                      <option value="Cash">Cash</option>
                      <option value="Bank Transfer">Bank Transfer</option>
                      <option value="Cheque">Cheque</option>
                      <option value="UPI">UPI</option>
                      <option value="Card">Card</option>
                    </select>
                  </div>

                  <div className="field-group button-group">
                    <div className="action-buttons">
                      <button onClick={handleAddPayment} className="btn btn-save">
                        <FaSave /> Add
                      </button>
                      <button onClick={handleCancel} className="btn btn-cancel">
                        <FaTimes /> Cancel
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </td>
          </tr>
        )}

        {/* Payment History Section */}
        {isExpanded && (
          <tr className="payment-history-row">
            <td colSpan="8">
              <div className="payment-history">
                <h4>Payment History</h4>
                {payment.paymentHistory && payment.paymentHistory.length > 0 ? (
                  <div className="history-table-container">
                    <table className="history-table">
                      <thead>
                        <tr>
                          <th>Date</th>
                          <th>Amount</th>
                          <th>Method</th>
                          <th>GRN Reference</th>
                          <th>Type</th>
                        </tr>
                      </thead>
                      <tbody>
                        {payment.paymentHistory.map((paymentEntry, index) => (
                          <tr key={index}>
                            <td>{new Date(paymentEntry.paymentDate).toLocaleDateString('en-IN')}</td>
                            <td className="amount">₹{paymentEntry.amount?.toFixed(2)}</td>
                            <td>{paymentEntry.paymentMethod}</td>
                            <td>
                              {paymentEntry.grnNumber ? (
                                <span className="grn-link">
                                  <FaBox /> {paymentEntry.grnNumber}
                                </span>
                              ) : (
                                <span className="no-grn">-</span>
                              )}
                            </td>
                            <td>
                              {paymentEntry.grnNumber ? (
                                <span className="grn-badge-small">GRN Based</span>
                              ) : (
                                <span className="manual-badge-small">Manual</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className="no-history">No payment history found</p>
                )}
              </div>
            </td>
          </tr>
        )}
      </>
    );
  };

  const currentPayments = activeTab === 'purchase' ? purchasePayments : salesPayments;
  const currentLoading = activeTab === 'purchase' ? loading.purchase : loading.sales;

  return (
    <Navbar>
      <ToastContainer position="top-center" autoClose={3000} />
      <div className="payments-container">
        <div className="payments-header-section">
          <div className="header-content">
            <h1 className="main-title">
              <FaReceipt className="title-icon" />
              Payments Management
            </h1>
            <p className="subtitle">Manage and track all your purchase and sales payments</p>
          </div>
        </div>

        <div className="payments-tabs-section">
          <div className="tabs-container">
            <button
              className={`tab-btn ${activeTab === 'purchase' ? 'active' : ''}`}
              onClick={() => setActiveTab('purchase')}
            >
              Purchase Payments
            </button>
            <button
              className={`tab-btn ${activeTab === 'sales' ? 'active' : ''}`}
              onClick={() => setActiveTab('sales')}
            >
              Sales Payments
            </button>
          </div>
        </div>

        <div className="payments-content-section">
          <div className="payments-section">
            <div className="section-header">
              <div className="section-title">
                <h2>
                  {activeTab === 'purchase' ? 'Purchase Order Payments' : 'Sales Invoice Payments'}
                </h2>
                <span className="payment-count">{currentPayments.length} records</span>
              </div>
              <button
                onClick={activeTab === 'purchase' ? fetchPurchasePayments : fetchSalesPayments}
                className="refresh-btn"
              >
                <FaSync /> Refresh
              </button>
            </div>

            {currentLoading ? (
              <div className="loading-state">
                <div className="loading-spinner"></div>
                <p>Loading {activeTab} payments...</p>
              </div>
            ) : (
              <div className="table-section">
                {currentPayments.length > 0 ? (
                  <div className="table-container">
                    <table className="payments-table">
                      <thead>
                        <tr>
                          <th>{activeTab === 'purchase' ? 'GRN / PO Number' : 'Invoice No'}</th>
                          <th>Company</th>
                          <th>{activeTab === 'purchase' ? 'Vendor' : 'Customer'}</th>
                          <th>Order Amount</th>
                          <th>Paid Amount</th>
                          <th>Remaining</th>
                          <th>Status</th>
                          <th>Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {currentPayments.map((payment, index) => (
                          <PaymentRow
                            key={payment.grnNumber || payment.poNumber || payment.invoiceNumber || index}
                            payment={payment}
                            type={activeTab}
                          />
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="empty-state">
                    <FaReceipt className="empty-icon" />
                    <h3>
                      {activeTab === 'purchase'
                        ? 'No Purchase Payment Records Found'
                        : 'No Sales Payment Records Found'
                      }
                    </h3>
                    <p>
                      {activeTab === 'purchase'
                        ? 'Create GRNs to see payment records here'
                        : 'Create sales invoices to see payment records here'
                      }
                    </p>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </Navbar>
  );
};

export default Payments;