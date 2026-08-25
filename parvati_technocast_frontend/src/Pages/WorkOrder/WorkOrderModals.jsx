import React, { useState, useEffect, useRef } from "react";
import { Formik, Form, Field, FieldArray, ErrorMessage } from "formik";
import * as Yup from "yup";
import { toast } from "react-toastify";
import { FaPlus, FaFileExport, FaTrash, FaEdit, FaSave, FaCopy, FaUserPlus, FaBan, FaBox, FaIndustry } from "react-icons/fa";
import axios from "axios";
import Select from 'react-select';

const TAX_SLABS = [
  { label: '0.1%', value: 0.1 },
  { label: '1%', value: 1 },
  { label: '5%', value: 5 },
  { label: '12%', value: 12 },
  { label: '18%', value: 18 },
  { label: '28%', value: 28 },
];

const UNIT_OPTIONS = [
  { value: "MTR", label: "Meter (Mtr.)" },
  { value: "NOS", label: "Numbers (No.)" },
  { value: "KGS", label: "Kilogram (Kg.)" },
  { value: "LTR", label: "Litre (L.)" }
];

const capitalizeFirstLetter = (str) => {
  if (!str) return "";
  return str.charAt(0).toUpperCase() + str.slice(1).toLowerCase();
};

// ============================================
// ADD CUSTOMER MODAL
// ============================================
export const AddCustomerModal = ({ isOpen, onClose, onCustomerCreated }) => {
  const [formData, setFormData] = useState({
    customerName: "",
    companyName: "",
    gstNumber: "",
    email: "",
    email2: "",
    email3: "",
    contactNumber: "",
    contactNumber2: "",
    contactNumber3: "",
    address: "",
    address2: "",
    city: "",
    pincode: "",
  });
  const [errors, setErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [addressCharCount, setAddressCharCount] = useState(0);
  const [address2CharCount, setAddress2CharCount] = useState(0);
  const [showConsigneeForm, setShowConsigneeForm] = useState(false);
  const [consigneeData, setConsigneeData] = useState({
    companyName: "",
    name: "",
    gstin: "",
    contact: "",
    email: "",
    addresses: []
  });

  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'auto';
    }
    return () => {
      document.body.style.overflow = 'auto';
    };
  }, [isOpen]);

  const validateForm = (values) => {
    const newErrors = {};

    if (!values.customerName) newErrors.customerName = "Customer Name is required";
    if (!values.email) newErrors.email = "Primary Email is required";
    else if (!/^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i.test(values.email)) newErrors.email = "Invalid email address";

    if (!values.contactNumber) newErrors.contactNumber = "Primary Contact is required";
    else if (!/^[0-9]+$/.test(values.contactNumber)) newErrors.contactNumber = "Must be only digits";
    else if (values.contactNumber.length !== 10) newErrors.contactNumber = "Must be exactly 10 digits";

    if (!values.gstNumber) newErrors.gstNumber = "GST Number is required";
    else if (values.gstNumber.length !== 15) newErrors.gstNumber = "GST number must be exactly 15 characters";

    if (!values.address) newErrors.address = "Address is required";
    else if (values.address.length > 80) newErrors.address = "Address cannot exceed 80 characters";

    if (values.address2 && values.address2.length > 80) newErrors.address2 = "Address cannot exceed 80 characters";

    if (!values.city) newErrors.city = "City is required";
    if (!values.pincode) newErrors.pincode = "Pincode is required";
    else if (!/^[0-9]{6}$/.test(values.pincode)) newErrors.pincode = "Pincode must be exactly 6 digits";

    if (values.email2 && !/^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i.test(values.email2)) newErrors.email2 = "Invalid email address";
    if (values.email3 && !/^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i.test(values.email3)) newErrors.email3 = "Invalid email address";

    if (values.contactNumber2 && !/^[0-9]*$/.test(values.contactNumber2)) newErrors.contactNumber2 = "Must be only digits";
    else if (values.contactNumber2 && values.contactNumber2.length !== 10) newErrors.contactNumber2 = "Must be exactly 10 digits";

    if (values.contactNumber3 && !/^[0-9]*$/.test(values.contactNumber3)) newErrors.contactNumber3 = "Must be only digits";
    else if (values.contactNumber3 && values.contactNumber3.length !== 10) newErrors.contactNumber3 = "Must be exactly 10 digits";

    return newErrors;
  };

  const handleChange = (e) => {
    const { name, value } = e.target;

    if (name === 'address' && value.length > 80) return;
    if (name === 'address2' && value.length > 80) return;

    setFormData(prev => ({ ...prev, [name]: value }));

    if (name === 'address') setAddressCharCount(value.length);
    if (name === 'address2') setAddress2CharCount(value.length);

    const fieldErrors = validateForm({ ...formData, [name]: value });
    setErrors(prev => ({ ...prev, [name]: fieldErrors[name] }));
  };

  const copyCustomerToConsignee = () => {
    setConsigneeData({
      companyName: formData.companyName || "",
      name: formData.customerName || "",
      gstin: formData.gstNumber || "",
      contact: formData.contactNumber || "",
      email: formData.email || "",
      addresses: [{
        address: formData.address || "",
        address2: formData.address2 || "",
        city: formData.city || "",
        pincode: formData.pincode || ""
      }]
    });
    toast.success("Customer details copied to Consignee!");
  };

  const addConsigneeAddress = () => {
    setConsigneeData(prev => ({
      ...prev,
      addresses: [...prev.addresses, { address: "", address2: "", city: "", pincode: "" }]
    }));
  };

  const removeConsigneeAddress = (index) => {
    setConsigneeData(prev => ({
      ...prev,
      addresses: prev.addresses.filter((_, i) => i !== index)
    }));
  };

  const updateConsigneeAddress = (index, field, value) => {
    setConsigneeData(prev => ({
      ...prev,
      addresses: prev.addresses.map((addr, i) =>
        i === index ? { ...addr, [field]: value } : addr
      )
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    const formErrors = validateForm(formData);
    if (Object.keys(formErrors).length > 0) {
      setErrors(formErrors);
      toast.error("Please fix the errors before submitting");
      return;
    }

    const submitData = {
      ...formData,
      consignee: showConsigneeForm ? consigneeData : {
        companyName: formData.companyName || "",
        name: formData.customerName || "",
        gstin: formData.gstNumber || "",
        contact: formData.contactNumber || "",
        email: formData.email || "",
        addresses: [{
          address: formData.address || "",
          address2: formData.address2 || "",
          city: formData.city || "",
          pincode: formData.pincode || ""
        }]
      }
    };

    setIsSubmitting(true);
    try {
      const response = await axios.post(
        `${import.meta.env.VITE_API_URL}/customer/create-customer`,
        submitData
      );

      toast.success("Customer created successfully!");
      onCustomerCreated(response.data);
      onClose();
      setFormData({
        customerName: "",
        companyName: "",
        gstNumber: "",
        email: "",
        email2: "",
        email3: "",
        contactNumber: "",
        contactNumber2: "",
        contactNumber3: "",
        address: "",
        address2: "",
        city: "",
        pincode: "",
      });
      setConsigneeData({
        companyName: "",
        name: "",
        gstin: "",
        contact: "",
        email: "",
        addresses: []
      });
      setShowConsigneeForm(false);
      setAddressCharCount(0);
      setAddress2CharCount(0);
      setErrors({});
    } catch (error) {
      if (error.response && error.response.data.field === "email") {
        setErrors(prev => ({ ...prev, email: "Customer with this email already exists" }));
        toast.error("Customer with this email already exists");
      } else {
        console.error("Error creating customer:", error);
        toast.error(error.response?.data?.message || "Failed to create customer");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content add-customer-modal" onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-title">Add New Customer</div>
          <button className="modal-close" onClick={onClose}>&times;</button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="modal-body">
            <div className="wo-model-details-grid">
              <div className="detail-row">
                <span className="detail-label">Customer Name *</span>
                <input
                  type="text"
                  name="customerName"
                  value={formData.customerName}
                  onChange={handleChange}
                  className={errors.customerName ? "error" : ""}
                />
                {errors.customerName && <div className="error-message">{errors.customerName}</div>}
              </div>

              <div className="detail-row">
                <span className="detail-label">Company Name</span>
                <input
                  type="text"
                  name="companyName"
                  value={formData.companyName}
                  onChange={handleChange}
                />
              </div>

              <div className="detail-row">
                <span className="detail-label">GST Number *</span>
                <input
                  type="text"
                  name="gstNumber"
                  value={formData.gstNumber}
                  onChange={handleChange}
                  maxLength="15"
                  className={errors.gstNumber ? "error" : ""}
                />
                {errors.gstNumber && <div className="error-message">{errors.gstNumber}</div>}
              </div>

              <div className="detail-row">
                <span className="detail-label">Primary Email *</span>
                <input
                  type="email"
                  name="email"
                  value={formData.email}
                  onChange={handleChange}
                  className={errors.email ? "error" : ""}
                />
                {errors.email && <div className="error-message">{errors.email}</div>}
              </div>

              <div className="detail-row">
                <span className="detail-label">Secondary Email</span>
                <input
                  type="email"
                  name="email2"
                  value={formData.email2}
                  onChange={handleChange}
                  className={errors.email2 ? "error" : ""}
                />
                {errors.email2 && <div className="error-message">{errors.email2}</div>}
              </div>

              <div className="detail-row">
                <span className="detail-label">Tertiary Email</span>
                <input
                  type="email"
                  name="email3"
                  value={formData.email3}
                  onChange={handleChange}
                  className={errors.email3 ? "error" : ""}
                />
                {errors.email3 && <div className="error-message">{errors.email3}</div>}
              </div>

              <div className="detail-row">
                <span className="detail-label">Primary Contact *</span>
                <input
                  type="text"
                  name="contactNumber"
                  value={formData.contactNumber}
                  onChange={handleChange}
                  maxLength="10"
                  className={errors.contactNumber ? "error" : ""}
                />
                {errors.contactNumber && <div className="error-message">{errors.contactNumber}</div>}
              </div>

              <div className="detail-row">
                <span className="detail-label">Secondary Contact</span>
                <input
                  type="text"
                  name="contactNumber2"
                  value={formData.contactNumber2}
                  onChange={handleChange}
                  maxLength="10"
                  className={errors.contactNumber2 ? "error" : ""}
                />
                {errors.contactNumber2 && <div className="error-message">{errors.contactNumber2}</div>}
              </div>

              <div className="detail-row">
                <span className="detail-label">Tertiary Contact</span>
                <input
                  type="text"
                  name="contactNumber3"
                  value={formData.contactNumber3}
                  onChange={handleChange}
                  maxLength="10"
                  className={errors.contactNumber3 ? "error" : ""}
                />
                {errors.contactNumber3 && <div className="error-message">{errors.contactNumber3}</div>}
              </div>

              <div className="detail-row">
                <span className="detail-label">Address Line 1 *</span>
                <div>
                  <textarea
                    name="address"
                    value={formData.address}
                    onChange={handleChange}
                    rows="3"
                    maxLength="80"
                    className={errors.address ? "error" : ""}
                  />
                  <div className="char-counter">{addressCharCount}/80 characters</div>
                  {errors.address && <div className="error-message">{errors.address}</div>}
                </div>
              </div>

              <div className="detail-row">
                <span className="detail-label">Address Line 2</span>
                <div>
                  <textarea
                    name="address2"
                    value={formData.address2}
                    onChange={handleChange}
                    rows="3"
                    maxLength="80"
                    className={errors.address2 ? "error" : ""}
                  />
                  <div className="char-counter">{address2CharCount}/80 characters</div>
                  {errors.address2 && <div className="error-message">{errors.address2}</div>}
                </div>
              </div>

              <div className="detail-row">
                <span className="detail-label">City *</span>
                <input
                  type="text"
                  name="city"
                  value={formData.city}
                  onChange={handleChange}
                  className={errors.city ? "error" : ""}
                />
                {errors.city && <div className="error-message">{errors.city}</div>}
              </div>

              <div className="detail-row">
                <span className="detail-label">Pincode *</span>
                <input
                  type="text"
                  name="pincode"
                  value={formData.pincode}
                  onChange={handleChange}
                  maxLength="6"
                  className={errors.pincode ? "error" : ""}
                />
                {errors.pincode && <div className="error-message">{errors.pincode}</div>}
              </div>
            </div>

            <div className="consignee-toggle-section">
              <button
                type="button"
                className="consignee-toggle-btn"
                onClick={() => setShowConsigneeForm(!showConsigneeForm)}
              >
                <FaUserPlus /> {showConsigneeForm ? "Hide" : "Add"} Consignee (Ship To) Details
              </button>
            </div>

            {showConsigneeForm && (
              <div className="copy-consignee-section">
                <button
                  type="button"
                  className="copy-consignee-btn"
                  onClick={copyCustomerToConsignee}
                >
                  <FaCopy /> Copy Customer Details to Consignee
                </button>
              </div>
            )}

            {showConsigneeForm && (
              <div className="consignee-form-section">
                <h3>Consignee Information</h3>

                <div className="detail-row">
                  <span className="detail-label">Company Name</span>
                  <input
                    type="text"
                    value={consigneeData.companyName}
                    onChange={(e) => setConsigneeData(prev => ({ ...prev, companyName: e.target.value }))}
                  />
                </div>

                <div className="detail-row">
                  <span className="detail-label">Contact Person</span>
                  <input
                    type="text"
                    value={consigneeData.name}
                    onChange={(e) => setConsigneeData(prev => ({ ...prev, name: e.target.value }))}
                  />
                </div>

                <div className="detail-row">
                  <span className="detail-label">GSTIN</span>
                  <input
                    type="text"
                    value={consigneeData.gstin}
                    onChange={(e) => setConsigneeData(prev => ({ ...prev, gstin: e.target.value }))}
                    maxLength="15"
                  />
                </div>

                <div className="detail-row">
                  <span className="detail-label">Contact Number</span>
                  <input
                    type="text"
                    value={consigneeData.contact}
                    onChange={(e) => setConsigneeData(prev => ({ ...prev, contact: e.target.value }))}
                    maxLength="10"
                  />
                </div>

                <div className="detail-row">
                  <span className="detail-label">Email</span>
                  <input
                    type="email"
                    value={consigneeData.email}
                    onChange={(e) => setConsigneeData(prev => ({ ...prev, email: e.target.value }))}
                  />
                </div>

                <h4>Shipping Addresses</h4>
                {consigneeData.addresses.map((addr, index) => (
                  <div key={index} className="consignee-address-item">
                    <div className="address-header">
                      <span>Address {index + 1}</span>
                      <button type="button" className="remove-address-btn" onClick={() => removeConsigneeAddress(index)}>
                        <FaTrash />
                      </button>
                    </div>
                    <div className="detail-row">
                      <span className="detail-label">Address Line 1</span>
                      <textarea
                        value={addr.address}
                        onChange={(e) => updateConsigneeAddress(index, 'address', e.target.value)}
                        rows="2"
                        maxLength="80"
                      />
                    </div>
                    <div className="detail-row">
                      <span className="detail-label">Address Line 2</span>
                      <textarea
                        value={addr.address2}
                        onChange={(e) => updateConsigneeAddress(index, 'address2', e.target.value)}
                        rows="2"
                        maxLength="80"
                      />
                    </div>
                    <div className="detail-row">
                      <span className="detail-label">City</span>
                      <input
                        type="text"
                        value={addr.city}
                        onChange={(e) => updateConsigneeAddress(index, 'city', e.target.value)}
                      />
                    </div>
                    <div className="detail-row">
                      <span className="detail-label">Pincode</span>
                      <input
                        type="text"
                        value={addr.pincode}
                        onChange={(e) => updateConsigneeAddress(index, 'pincode', e.target.value)}
                        maxLength="6"
                      />
                    </div>
                  </div>
                ))}
                <button type="button" className="add-address-btn" onClick={addConsigneeAddress}>
                  <FaPlus /> Add Shipping Address
                </button>
              </div>
            )}
          </div>

          <div className="modal-footer">
            <button type="button" className="cancel-btn" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="submit-btn" disabled={isSubmitting}>
              {isSubmitting ? "Creating..." : "Create Customer"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

// ============================================
// CANCEL WORK ORDER MODAL (FULL WIDTH WARNING - UPDATED)
// ============================================
export const CancelWorkOrderModal = ({ isOpen, onClose, workOrder, onConfirm }) => {
  const [products, setProducts] = useState([]);
  const [createdQuantities, setCreatedQuantities] = useState({});
  const [minCreatedQuantities, setMinCreatedQuantities] = useState({});
  const [isLoading, setIsLoading] = useState(false);
  const [summary, setSummary] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen && workOrder) {
      fetchProductsForCancel();
    }
  }, [isOpen, workOrder]);

  const fetchProductsForCancel = async () => {
    setIsLoading(true);
    try {
      const response = await axios.get(
        `${import.meta.env.VITE_API_URL}/workorder/get-products-for-cancel/${workOrder.workOrderNumber}`
      );

      const data = response.data.data;

      const enhancedProducts = data.products.map(product => {
        const originalFromStock = workOrder.items?.find(
          i => i.bomId === product.bomId
        )?.fromProducedStock || 0;

        const soldQty = product.soldQuantity || 0;
        const soldFromStock = Math.min(soldQty, originalFromStock);
        const remainingStock = originalFromStock - soldFromStock;
        const remainingManufactured = product.remainingQuantity - remainingStock;

        return {
          ...product,
          originalFromStock,
          soldFromStock,
          remainingStock,
          remainingManufactured,
        };
      });

      setProducts(enhancedProducts);
      setSummary(data.summary);

      const initialQuantities = {};
      const initialMinQuantities = {};

      enhancedProducts.forEach(product => {
        if (product.canBePartiallyCancelled) {
          const minQty = product.remainingStock;
          initialMinQuantities[product.bomId] = minQty;
          initialQuantities[product.bomId] = minQty;
        }
      });

      setMinCreatedQuantities(initialMinQuantities);
      setCreatedQuantities(initialQuantities);

      const productsWithMinStock = enhancedProducts.filter(p => p.remainingStock > 0);
      if (productsWithMinStock.length > 0) {
        toast.warning(
          productsWithMinStock.map(p =>
            `⚠️ ${p.productName}: ${p.remainingStock} stock item(s) remain unsold - Minimum Created Qty = ${p.remainingStock}`
          ).join('\n'),
          { autoClose: 8000, position: "top-center" }
        );
      }

    } catch (error) {
      console.error("Error fetching products for cancel:", error);
      toast.error("Failed to load product details");
    } finally {
      setIsLoading(false);
    }
  };

  const handleQuantityChange = (bomId, value) => {
    const product = products.find(p => p.bomId === bomId);
    const maxValue = product?.remainingQuantity || 0;
    const minValue = minCreatedQuantities[bomId] || 0;

    let numValue = parseFloat(value) || minValue;

    if (numValue < minValue) {
      numValue = minValue;
      toast.warning(`Minimum ${minValue} unit(s) must be created for ${product?.productName} (unsold stock items)`);
    }
    if (numValue > maxValue) {
      numValue = maxValue;
    }

    setCreatedQuantities(prev => ({
      ...prev,
      [bomId]: numValue
    }));
  };

  const handleConfirm = async () => {
    let hasError = false;
    const errors = [];

    for (const product of products) {
      const createdQty = createdQuantities[product.bomId] || 0;
      const minRequired = minCreatedQuantities[product.bomId] || 0;

      if (createdQty < minRequired) {
        errors.push(`${product.productName}: Need minimum ${minRequired} (${minRequired} unsold stock item(s) must be created)`);
        hasError = true;
      }
    }

    if (hasError) {
      errors.forEach(err => toast.error(err));
      return;
    }

    const createdProducts = products
      .filter(p => p.canBePartiallyCancelled && createdQuantities[p.bomId] > 0)
      .map(p => ({
        bomId: p.bomId,
        productName: p.productName,
        quantity: createdQuantities[p.bomId]
      }));

    setIsSubmitting(true);
    try {
      await onConfirm(createdProducts);
      toast.success("Work order cancellation processed successfully!");
      onClose();
    } catch (error) {
      console.error("Error cancelling work order:", error);
      toast.error(error.response?.data?.message || "Failed to cancel work order");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isOpen) return null;

  const hasSales = summary?.fullySoldProducts > 0 || summary?.partiallySoldProducts > 0;
  const remainingProducts = products.filter(p => p.remainingQuantity > 0);

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content cancel-workorder-modal" onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-title">
            Cancel Work Order: {workOrder?.workOrderNumber}
          </div>
          <button className="modal-close" onClick={onClose}>&times;</button>
        </div>

        <div className="modal-body">
          {isLoading ? (
            <div className="loading-container">
              <div className="spinner"></div>
              <p>Loading product details...</p>
            </div>
          ) : (
            <>
              {summary && (
                <div className="cancel-summary">
                  <h4>Work Order Summary</h4>
                  <div className="summary-stats">
                    <div className="stat-item">
                      <span className="stat-label">Total Products:</span>
                      <span className="stat-value">{summary.totalProducts}</span>
                    </div>
                    {hasSales && (
                      <>
                        <div className="stat-item warning">
                          <span className="stat-label">Already Sold:</span>
                          <span className="stat-value">{summary.fullySoldProducts + summary.partiallySoldProducts}</span>
                        </div>
                        <div className="stat-item">
                          <span className="stat-label">Remaining Unsold:</span>
                          <span className="stat-value">{summary.unsoldProducts + summary.partiallySoldProducts}</span>
                        </div>
                      </>
                    )}
                  </div>
                  {hasSales && (
                    <div className="info-message">
                      <strong>Note:</strong> Products already sold CANNOT be cancelled.
                      Only remaining/unsold quantities can be processed.
                    </div>
                  )}
                </div>
              )}

              <div className="cancel-products-list">
                <h4>
                  {hasSales ? 'Remaining Products (Unsold/Partial)' : 'All Products'}
                </h4>

                {remainingProducts.length === 0 ? (
                  <div className="no-products-message">
                    All products in this work order have been sold. Cannot cancel.
                  </div>
                ) : (
                  <div className="products-table-container">
                    <table className="cancel-products-table">
                      <thead>
                        <tr>
                          <th>Product Name</th>
                          <th>Original Qty</th>
                          {hasSales && <th>Sold Qty</th>}
                          <th>Remaining Qty</th>
                          <th style={{ backgroundColor: '#fff3e0' }}>Min Required*</th>
                          <th>Created Qty</th>
                          <th>Will Restore</th>
                        </tr>
                      </thead>
                      <tbody>
                        {remainingProducts.map(product => {
                          const minRequired = minCreatedQuantities[product.bomId] || 0;
                          const isStockRemaining = minRequired > 0;
                          const currentCreated = createdQuantities[product.bomId] ?? minRequired;

                          return (
                            <React.Fragment key={product.bomId}>
                              {/* Main Product Row */}
                              <tr className={isStockRemaining ? "has-min-requirement" : ""}>
                                <td className="product-cell">
                                  <div className="product-name" style={{ fontWeight: isStockRemaining ? 'bold' : 'normal' }}>
                                    {product.productName}
                                  </div>
                                  <div className="product-desc">{product.description}</div>
                                </td>
                                <td className="text-center">{product.originalQuantity}</td>
                                {hasSales && (
                                  <td className="text-center">
                                    <span style={{ fontWeight: 'bold', color: '#e67e22' }}>{product.soldQuantity}</span>
                                  </td>
                                )}
                                <td className="text-center">
                                  <span style={{ fontWeight: 'bold' }}>{product.remainingQuantity}</span>
                                </td>
                                <td className="text-center min-required-cell" style={{ backgroundColor: '#fff3e0' }}>
                                  <span className="min-qty-badge">{minRequired}</span>
                                  {minRequired > 0 && (
                                    <div className="cannot-be-zero">CANNOT BE 0</div>
                                  )}
                                </td>
                                <td className="text-center">
                                  <input
                                    type="number"
                                    className="created-qty-input"
                                    value={currentCreated}
                                    onChange={(e) => handleQuantityChange(product.bomId, e.target.value)}
                                    min={minRequired}
                                    max={product.remainingQuantity}
                                    step="0.01"
                                    data-has-min={minRequired > 0}
                                  />
                                  {minRequired > 0 && currentCreated === minRequired && (
                                    <div className="minimum-met">✓ Minimum met</div>
                                  )}
                                  {minRequired > 0 && currentCreated > minRequired && (
                                    <div className="extra-manufactured">+{currentCreated - minRequired} extra from manufactured</div>
                                  )}
                                </td>
                                <td className="text-center">
                                  <span className="will-restore-value">
                                    {product.remainingQuantity - currentCreated}
                                  </span>
                                </td>
                              </tr>

                              {/* Warning Row - Full Width (only if stock remaining) */}
                              {isStockRemaining && (
                                <tr className="warning-row">
                                  <td colSpan="7" className="warning-full-width">
                                    <div className="stock-warning-full">
                                      MUST CREATE: {minRequired} unit(s) from stock (unsold)
                                    </div>
                                  </td>
                                </tr>
                              )}

                              {/* Stock Info Row - Full Width (if stock was used originally) */}
                              {product.originalFromStock > 0 && (
                                <tr className="stock-info-row">
                                  <td colSpan="7" className="stock-info-full-width">
                                    <div className="stock-details-full">
                                      📦 Stock used: {product.originalFromStock} | Sold from stock: {product.soldFromStock} | Remaining stock: {product.remainingStock}
                                      {product.remainingManufactured > 0 && (
                                        <span className="manufactured-detail"> | 🔧 Manufactured remaining: {product.remainingManufactured}</span>
                                      )}
                                    </div>
                                  </td>
                                </tr>
                              )}
                            </React.Fragment>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              <div className="cancel-legend">
                <div className="warning-box">
                  <p>⚠️ IMPORTANT RULE: Sales always use STOCK first!</p>
                  <p>Any unsold stock items MUST be created (cannot be set to 0). These items are already produced and just need to be saved.</p>
                </div>

                <p><strong className="min-required-text">*Min Required:</strong> Unsold stock items that MUST be created. <strong className="cannot-be-zero-text">Cannot be 0!</strong></p>
                <p><strong>Created Qty:</strong> Total products to save as produced. <strong className="min-required-text">Minimum = unsold stock items.</strong></p>
                <p><strong>Will Restore:</strong> Quantity NOT created (raw materials restored to inventory).</p>

                <div className="example-box">
                  <strong>Example:</strong> Stock=4, Sold=3 → Remaining Stock=1 → <strong className="min-required-text">Min Created MUST be 1</strong> (cannot be 0)
                </div>
              </div>
            </>
          )}
        </div>

        <div className="modal-footer">
          <button type="button" className="cancel-btn" onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className="confirm-cancel-btn"
            onClick={handleConfirm}
            disabled={isLoading || remainingProducts.length === 0 || isSubmitting}
          >
            {isSubmitting ? (
              <>
                <div className="button-loader"></div>
                Processing...
              </>
            ) : (
              <>
                <FaBan /> Confirm Cancellation
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};


// ============================================
// WORK ORDER FORM (CREATE)
// ============================================
export const WorkOrderForm = ({ customers, purchaseOrders, bomProducts, onCustomerCreated, onWorkOrderCreated, checkInventory }) => {
  const [gstType, setGstType] = useState("intra");
  const [consigneeOptions, setConsigneeOptions] = useState([]);
  const [producedStockInfo, setProducedStockInfo] = useState({});
  const [showAddCustomerModal, setShowAddCustomerModal] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const fetchConsigneeForCustomer = async (customerId) => {
    try {
      const response = await axios.get(
        `${import.meta.env.VITE_API_URL}/customer/get-consignee/${customerId}`
      );
      const consignee = response.data;

      if (consignee && consignee.addresses && consignee.addresses.length > 0) {
        const options = consignee.addresses.map(addr => ({
          value: addr.addressId,
          label: `${consignee.companyName} - ${addr.address}, ${addr.city}`,
          addressData: addr,
          consigneeData: consignee
        }));
        setConsigneeOptions(options);
        return options;
      } else {
        setConsigneeOptions([]);
        return [];
      }
    } catch (error) {
      console.error("Error fetching consignee:", error);
      setConsigneeOptions([]);
      return [];
    }
  };

  const checkProducedStock = async (bomId) => {
    try {
      const response = await axios.get(
        `${import.meta.env.VITE_API_URL}/workorder/check-produced-stock/${bomId}`
      );
      return response.data.data;
    } catch (error) {
      console.error("Error checking produced stock:", error);
      return { hasStock: false, availableQuantity: 0 };
    }
  };

  const calculateTotals = (items, receiverGST = "", taxSlab = 18) => {
    const subtotal = items.reduce((sum, item) => sum + (item.quantity || 0) * (item.unitPrice || 0), 0);
    const isIntraState = receiverGST?.startsWith("24");
    const taxRate = taxSlab;

    const cgst = isIntraState ? +(subtotal * (taxRate / 2 / 100)).toFixed(2) : 0;
    const sgst = isIntraState ? +(subtotal * (taxRate / 2 / 100)).toFixed(2) : 0;
    const igst = !isIntraState ? +(subtotal * (taxRate / 100)).toFixed(2) : 0;
    const total = +(subtotal + cgst + sgst + igst).toFixed(2);

    return { subtotal, cgst, sgst, igst, total };
  };

  const initialValues = {
    workOrderDate: new Date().toISOString().split("T")[0],
    poNumber: "",
    poDate: "",
    receiver: {
      companyName: "",
      name: "",
      gstin: "",
      address: "",
      address2: "",
      city: "",
      pincode: "",
      contact: "",
      email: "",
      customerId: ""
    },
    consignee: {
      companyName: "",
      name: "",
      gstin: "",
      address: "",
      address2: "",
      city: "",
      pincode: "",
      contact: "",
      email: ""
    },
    items: [
      {
        name: "",
        description: "",
        hsn: "",
        quantity: "",
        unitPrice: "",
        units: "",
        bomId: "",
        fromProducedStock: 0,
        producedProductId: ""
      }
    ],
    taxSlab: 18
  };

  const validationSchema = Yup.object().shape({
    workOrderDate: Yup.string().required("Work Order Date is required"),
    receiver: Yup.object({
      companyName: Yup.string().required("Company name required"),
      name: Yup.string().required("Receiver name required"),
      gstin: Yup.string().required("GSTIN required"),
      address: Yup.string().required("Address required"),
      contact: Yup.string().required("Contact required"),
      city: Yup.string(),
      pincode: Yup.string(),
      email: Yup.string().email("Invalid email").required("Email required")
    }),
    consignee: Yup.object({
      companyName: Yup.string().required("Company name required"),
      name: Yup.string().required("Consignee name required"),
      gstin: Yup.string().required("GSTIN required"),
      address: Yup.string().required("Address required"),
      contact: Yup.string().required("Contact required"),
      city: Yup.string(),
      pincode: Yup.string(),
      email: Yup.string().email("Invalid email").required("Email required")
    }),
    taxSlab: Yup.number().required("Tax slab is required"),
    items: Yup.array().of(
      Yup.object({
        name: Yup.string().required("Item name required"),
        quantity: Yup.number()
          .required("Quantity required")
          .moreThan(0, "Quantity must be greater than 0"),
        unitPrice: Yup.number().required("Unit price required").moreThan(0),
        units: Yup.string().required("Unit selection required"),
        fromProducedStock: Yup.number().min(0, "Cannot be negative")
      })
    )
  });

  const handleCompanySelect = async (selectedOption, setFieldValue) => {
    if (selectedOption) {
      const selectedCustomer = selectedOption.customerData;
      setFieldValue("receiver.companyName", selectedCustomer.companyName);
      setFieldValue("receiver.name", selectedCustomer.customerName);
      setFieldValue("receiver.gstin", selectedCustomer.gstNumber);
      setFieldValue("receiver.address", selectedCustomer.address);
      setFieldValue("receiver.address2", selectedCustomer.address2 || "");
      setFieldValue("receiver.city", selectedCustomer.city);
      setFieldValue("receiver.pincode", selectedCustomer.pincode);
      setFieldValue("receiver.contact", selectedCustomer.contactNumber);
      setFieldValue("receiver.email", selectedCustomer.email);
      setFieldValue("receiver.customerId", selectedCustomer.customerId);

      const isIntraState = selectedCustomer.gstNumber?.slice(0, 2) === "24";
      setGstType(isIntraState ? "intra" : "inter");

      await fetchConsigneeForCustomer(selectedCustomer.customerId);
    }
  };

  const handleConsigneeSelect = (selectedOption, setFieldValue) => {
    if (selectedOption) {
      const { consigneeData, addressData } = selectedOption;

      setFieldValue("consignee.companyName", consigneeData.companyName);
      setFieldValue("consignee.name", consigneeData.name);
      setFieldValue("consignee.gstin", consigneeData.gstin);
      setFieldValue("consignee.contact", consigneeData.contact);
      setFieldValue("consignee.email", consigneeData.email);
      setFieldValue("consignee.address", addressData.address);
      setFieldValue("consignee.address2", addressData.address2 || "");
      setFieldValue("consignee.city", addressData.city);
      setFieldValue("consignee.pincode", addressData.pincode);
    }
  };

  const copyReceiverToConsignee = (setFieldValue, values) => {
    setFieldValue("consignee.companyName", values.receiver.companyName);
    setFieldValue("consignee.name", values.receiver.name);
    setFieldValue("consignee.gstin", values.receiver.gstin);
    setFieldValue("consignee.address", values.receiver.address);
    setFieldValue("consignee.address2", values.receiver.address2);
    setFieldValue("consignee.city", values.receiver.city);
    setFieldValue("consignee.pincode", values.receiver.pincode);
    setFieldValue("consignee.contact", values.receiver.contact);
    setFieldValue("consignee.email", values.receiver.email);
    toast.success("Consignee details copied from Receiver");
  };

  const handleItemSelect = async (selectedOption, index, setFieldValue, values) => {
    if (selectedOption) {
      const bomData = selectedOption.bomData;

      setFieldValue(`items.${index}.bomId`, bomData.bomId);
      setFieldValue(`items.${index}.name`, bomData.productName);
      setFieldValue(`items.${index}.description`, bomData.description);
      setFieldValue(`items.${index}.hsn`, bomData.hsnCode);
      setFieldValue(`items.${index}.units`, bomData.unit || "");

      const stockInfo = await checkProducedStock(bomData.bomId);

      if (stockInfo.hasStock && stockInfo.availableQuantity > 0) {
        setProducedStockInfo(prev => ({
          ...prev,
          [index]: {
            available: stockInfo.availableQuantity,
            producedProductId: stockInfo.producedProductId,
            productName: stockInfo.productName
          }
        }));

        setFieldValue(`items.${index}.producedProductId`, stockInfo.producedProductId);
        setFieldValue(`items.${index}.availableStock`, stockInfo.availableQuantity);

        toast.info(
          `📦 ${stockInfo.availableQuantity} units of "${bomData.productName}" are already produced and available in stock! You can use this stock instead of manufacturing from scratch.`,
          { autoClose: 8000 }
        );
      } else {
        setProducedStockInfo(prev => ({
          ...prev,
          [index]: null
        }));
        setFieldValue(`items.${index}.producedProductId`, "");
        setFieldValue(`items.${index}.availableStock`, 0);
      }

      toast.info(
        `To make 1 ${bomData.productName} you need: ${bomData.items.map(i =>
          `${i.requiredQty} ${i.itemName}`
        ).join(", ")}`,
        {
          autoClose: false,
          closeOnClick: false,
          draggable: false,
          closeButton: true
        }
      );
    }
  };

  const handleFromStockChange = (e, index, setFieldValue, values) => {
    const value = parseInt(e.target.value) || 0;
    const totalQty = values.items[index].quantity || 0;
    const maxStock = producedStockInfo[index]?.available || 0;
    const validValue = Math.max(0, Math.min(value, totalQty, maxStock));

    setFieldValue(`items.${index}.fromProducedStock`, validValue);
  };

  const handleSubmit = async (values, { resetForm }) => {
    toast.dismiss();

    if (isSubmitting) {
      return;
    }

    setIsSubmitting(true);

    try {
      for (const item of values.items) {
        const toManufacture = (item.quantity || 0) - (item.fromProducedStock || 0);

        if (toManufacture > 0) {
          const inventoryCheck = await checkInventory(item.name, toManufacture);
          if (!inventoryCheck.canProduce) {
            toast.error(`${item.name}: ${inventoryCheck.message}`, {
              autoClose: false,
              closeOnClick: false,
              draggable: false,
              closeButton: true
            });
            setIsSubmitting(false);
            return;
          }
        }
      }

      const totals = calculateTotals(values.items, values.receiver.gstin, values.taxSlab);
      const newWorkOrder = {
        ...values,
        ...totals
      };

      const response = await axios.post(
        `${import.meta.env.VITE_API_URL}/workorder/create-workorder`,
        newWorkOrder
      );

      const totalFromStock = values.items.reduce((sum, item) => sum + (item.fromProducedStock || 0), 0);
      const totalManufactured = values.items.reduce((sum, item) => sum + ((item.quantity || 0) - (item.fromProducedStock || 0)), 0);

      let successMsg = "Work order created successfully!";
      if (totalFromStock > 0) {
        successMsg += ` 📦 ${totalFromStock} units used from stock, 🔧 ${totalManufactured} units to manufacture.`;
      }
      toast.success(successMsg);

      onWorkOrderCreated(response.data.data);
      resetForm();
      setConsigneeOptions([]);
      setProducedStockInfo({});

    } catch (error) {
      console.error("Error saving work order:", error);
      toast.error(error.response?.data?.message || "Failed to save work order");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <>
      <div className="form-container">
        <Formik
          initialValues={initialValues}
          validationSchema={validationSchema}
          validateOnBlur={false}
          validateOnChange={false}
          onSubmit={handleSubmit}
        >
          {({ values, setFieldValue, errors, submitCount }) => {
            const totals = calculateTotals(values.items, values.receiver.gstin, values.taxSlab);

            return (
              <Form>
                <div className="po-form-header">
                  <h2>Create Work Order</h2>
                  <div className="date-container">
                    <span className="date-label">Date:</span>
                    <Field
                      name="workOrderDate"
                      type="date"
                      className="workorder-date-editable"
                    />
                  </div>
                </div>

                <div className="section-header-wrapper">
                  <h3>Receiver (Billed To)</h3>
                  <button
                    type="button"
                    className="add-customer-btn"
                    onClick={() => setShowAddCustomerModal(true)}
                  >
                    <FaUserPlus /> Add Customer
                  </button>
                </div>

                <div className="form-row-2cols">
                  <div className="field-wrapper">
                    <label>Company Name</label>
                    <Select
                      className="react-select-container"
                      classNamePrefix="react-select"
                      options={customers.map(customer => ({
                        value: customer.companyName,
                        label: customer.companyName,
                        customerData: customer
                      }))}
                      onChange={(selectedOption) => handleCompanySelect(selectedOption, setFieldValue)}
                      value={values.receiver.companyName ? {
                        value: values.receiver.companyName,
                        label: values.receiver.companyName
                      } : null}
                      placeholder="Select Company"
                      isSearchable={true}
                      noOptionsMessage={() => "No companies found"}
                    />
                  </div>
                  <div className="field-wrapper">
                    <label>Customer Name</label>
                    <Field name="receiver.name" readOnly />
                  </div>
                </div>

                <div className="form-row-3cols">
                  <div className="field-wrapper">
                    <label>GSTIN</label>
                    <Field name="receiver.gstin" readOnly />
                  </div>
                  <div className="field-wrapper">
                    <label>Contact</label>
                    <Field name="receiver.contact" readOnly />
                  </div>
                  <div className="field-wrapper">
                    <label>Email</label>
                    <Field name="receiver.email" type="email" readOnly />
                  </div>
                </div>

                <div className="form-row-2cols">
                  <div className="field-wrapper">
                    <label>Address</label>
                    <Field name="receiver.address" as="textarea" rows="2" readOnly />
                  </div>
                  <div className="field-wrapper">
                    <label>Address Line 2</label>
                    <Field name="receiver.address2" as="textarea" rows="2" readOnly />
                  </div>
                </div>

                <div className="form-row-2cols">
                  <div className="field-wrapper">
                    <label>City</label>
                    <Field name="receiver.city" readOnly />
                  </div>
                  <div className="field-wrapper">
                    <label>Pincode</label>
                    <Field name="receiver.pincode" readOnly />
                  </div>
                </div>

                <div className="section-header-wrapper">
                  <h3>Consignee (Shipped To)</h3>
                  <button
                    type="button"
                    className="copy-receiver-btn"
                    onClick={() => copyReceiverToConsignee(setFieldValue, values)}
                  >
                    <FaCopy /> Same as Receiver
                  </button>
                </div>

                <div className="form-row-2cols">
                  <div className="field-wrapper">
                    <label>Company Name</label>
                    <Select
                      className="react-select-container"
                      classNamePrefix="react-select"
                      options={consigneeOptions}
                      onChange={(selectedOption) => handleConsigneeSelect(selectedOption, setFieldValue)}
                      value={consigneeOptions.find(opt =>
                        opt.consigneeData?.companyName === values.consignee.companyName &&
                        opt.addressData?.address === values.consignee.address
                      ) || null}
                      placeholder="Select Consignee Address"
                      isSearchable={true}
                      noOptionsMessage={() => "No consignee addresses available"}
                      isDisabled={!values.receiver.customerId}
                    />
                    <ErrorMessage name="consignee.companyName" component="div" className="error-message" />
                  </div>
                  <div className="field-wrapper">
                    <label>Name</label>
                    <Field name="consignee.name" />
                    <ErrorMessage name="consignee.name" component="div" className="error-message" />
                  </div>
                </div>

                <div className="form-row-3cols">
                  <div className="field-wrapper">
                    <label>GSTIN</label>
                    <Field name="consignee.gstin" />
                    <ErrorMessage name="consignee.gstin" component="div" className="error-message" />
                  </div>
                  <div className="field-wrapper">
                    <label>Contact</label>
                    <Field name="consignee.contact" />
                    <ErrorMessage name="consignee.contact" component="div" className="error-message" />
                  </div>
                  <div className="field-wrapper">
                    <label>Email</label>
                    <Field name="consignee.email" type="email" />
                    <ErrorMessage name="consignee.email" component="div" className="error-message" />
                  </div>
                </div>

                <div className="form-row-2cols">
                  <div className="field-wrapper">
                    <label>Address</label>
                    <Field name="consignee.address" as="textarea" rows="2" />
                  </div>
                  <div className="field-wrapper">
                    <label>Address Line 2</label>
                    <Field name="consignee.address2" as="textarea" rows="2" />
                  </div>
                </div>

                <div className="form-row-2cols">
                  <div className="field-wrapper">
                    <label>City</label>
                    <Field name="consignee.city" />
                  </div>
                  <div className="field-wrapper">
                    <label>Pincode</label>
                    <Field name="consignee.pincode" />
                  </div>
                </div>

                <h3>Product Details</h3>
                <FieldArray name="items">
                  {({ push, remove }) => (
                    <div className="form-items">
                      {values.items.map((item, index) => {
                        const stockInfo = producedStockInfo[index];
                        const totalQty = item.quantity || 0;
                        const fromStock = item.fromProducedStock || 0;
                        const toManufacture = totalQty - fromStock;

                        return (
                          <div className="item-row" key={index}>
                            <Select
                              className="react-select-container"
                              classNamePrefix="react-select"
                              options={bomProducts.map(bom => ({
                                value: bom.bomId,
                                label: bom.productName,
                                bomData: bom
                              }))}
                              onChange={(selectedOption) => handleItemSelect(selectedOption, index, setFieldValue, values)}
                              placeholder="Products"
                              isSearchable={true}
                              noOptionsMessage={() => "No products found"}
                            />
                            <Field name={`items.${index}.description`} placeholder="Description" readOnly />
                            <Field name={`items.${index}.hsn`} placeholder="HSN Code" readOnly />

                            {stockInfo && (
                              <div className="stock-info-badge">
                                <FaBox /> {stockInfo.available} available in stock
                              </div>
                            )}

                            <Field
                              name={`items.${index}.quantity`}
                              type="number"
                              placeholder="Total Qty"
                              min="0.01"
                              step="0.01"
                            />

                            {stockInfo && (
                              <div className="field-wrapper">
                                <label>📦 From Stock</label>
                                <Field
                                  name={`items.${index}.fromProducedStock`}
                                  type="number"
                                  placeholder="From Stock"
                                  min="0"
                                  max={Math.min(totalQty, stockInfo.available)}
                                />
                              </div>
                            )}

                            <Field name={`items.${index}.unitPrice`} type="number" placeholder="Unit Price" />
                            <div className="field-wrapper">
                              <Field
                                name={`items.${index}.units`}
                                placeholder="Units"
                                readOnly
                                className="readonly-field"
                              />
                            </div>

                            {stockInfo && totalQty > 0 && (
                              <div className="qty-summary">
                                <span className="from-stock">📦 {fromStock}</span>
                                <span className="to-manufacture">🔧 {toManufacture}</span>
                              </div>
                            )}

                            {values.items.length > 1 && (
                              <button type="button" className="remove-btn" onClick={() => remove(index)}>
                                <FaTrash />
                              </button>
                            )}
                          </div>
                        );
                      })}
                      <button
                        type="button"
                        className="add-btn"
                        onClick={() => push({
                          name: "", description: "", hsn: "", quantity: 0, unitPrice: 0, units: "",
                          bomId: "", fromProducedStock: 0, producedProductId: ""
                        })}
                      >
                        + Add Item
                      </button>
                    </div>
                  )}
                </FieldArray>

                <h3>Tax Information</h3>
                <div className="form-row-tax-slab">
                  <div className="field-wrapper tax-slab-wrapper">
                    <label>Tax Slab</label>
                    <Field
                      as="select"
                      name="taxSlab"
                      className="tax-slab-select"
                      onChange={(e) => setFieldValue("taxSlab", Number(e.target.value))}
                    >
                      {TAX_SLABS.map((slab) => (
                        <option key={slab.value} value={slab.value}>
                          {slab.label}
                        </option>
                      ))}
                    </Field>
                    <ErrorMessage name="taxSlab" component="div" className="error-message" />
                  </div>
                </div>

                <div className="totals">
                  <p>Subtotal: ₹{totals.subtotal.toFixed(2)}</p>
                  {totals.cgst > 0 && (
                    <p>CGST ({values.taxSlab / 2}%): ₹{totals.cgst.toFixed(2)}</p>
                  )}
                  {totals.sgst > 0 && (
                    <p>SGST ({values.taxSlab / 2}%): ₹{totals.sgst.toFixed(2)}</p>
                  )}
                  {totals.igst > 0 && (
                    <p>IGST ({values.taxSlab}%): ₹{totals.igst.toFixed(2)}</p>
                  )}
                  <p>Total: ₹{totals.total.toFixed(2)}</p>
                </div>

                <div className="submit-btn-container">
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className={isSubmitting ? "submitting" : "submit-btn"}
                  >
                    {isSubmitting ? "Submitting..." : "Submit Work Order"}
                  </button>
                </div>
              </Form>
            );
          }}
        </Formik>
      </div>

      <AddCustomerModal
        isOpen={showAddCustomerModal}
        onClose={() => setShowAddCustomerModal(false)}
        onCustomerCreated={(newCustomer) => {
          onCustomerCreated(newCustomer);
          setShowAddCustomerModal(false);
        }}
      />
    </>
  );
};

// ============================================
// WORK ORDER MODAL (VIEW/EDIT)
// ============================================
export const WorkOrderModal = ({ workOrder, customers, bomProducts, onClose, onExport, onUpdate, onDelete, onCancel, checkInventory, checkProducedStockAvailability }) => {
  const [isEditing, setIsEditing] = useState(false);
  const [editedWorkOrder, setEditedWorkOrder] = useState({});
  const [errors, setErrors] = useState({});
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);
  const [modalConsigneeOptions, setModalConsigneeOptions] = useState([]);
  const [modalProducedStockInfo, setModalProducedStockInfo] = useState({});

  useEffect(() => {
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = 'auto';
    };
  }, []);

  useEffect(() => {
    if (workOrder) {
      const itemsWithBomId = workOrder.items.map(item => ({
        ...item,
        bomId: item.bomId || findBomIdByName(item.name),
        units: item.units || "",
        fromProducedStock: item.fromProducedStock || 0,
        isExisting: true
      }));

      setEditedWorkOrder({
        ...workOrder,
        items: itemsWithBomId,
        consignee: workOrder.consignee || {
          companyName: "",
          name: "",
          gstin: "",
          address: "",
          address2: "",
          city: "",
          pincode: "",
          contact: "",
          email: ""
        }
      });
      setErrors({});

      if (workOrder.receiver?.customerId) {
        fetchConsigneeForCustomerModal(workOrder.receiver.customerId);
      }

      fetchStockInfoForItems(itemsWithBomId);
    }
  }, [workOrder]);

  const fetchStockInfoForItems = async (items) => {
    const stockInfo = {};
    for (const item of items) {
      if (item.bomId) {
        try {
          const response = await axios.get(
            `${import.meta.env.VITE_API_URL}/workorder/check-produced-stock/${item.bomId}`
          );
          const info = response.data.data;
          if (info.hasStock) {
            stockInfo[item.bomId] = {
              available: info.availableQuantity,
              producedProductId: info.producedProductId,
              currentlyAllocated: item.fromProducedStock || 0
            };
          }
        } catch (error) {
          console.error("Error fetching stock info:", error);
        }
      }
    }
    setModalProducedStockInfo(stockInfo);
  };

  const fetchConsigneeForCustomerModal = async (customerId) => {
    try {
      const response = await axios.get(
        `${import.meta.env.VITE_API_URL}/customer/get-consignee/${customerId}`
      );
      const consignee = response.data;

      if (consignee && consignee.addresses && consignee.addresses.length > 0) {
        const options = consignee.addresses.map(addr => ({
          value: addr.addressId,
          label: `${consignee.companyName} - ${addr.address}, ${addr.city}`,
          addressData: addr,
          consigneeData: consignee
        }));
        setModalConsigneeOptions(options);
      } else {
        setModalConsigneeOptions([]);
      }
    } catch (error) {
      console.error("Error fetching consignee:", error);
      setModalConsigneeOptions([]);
    }
  };

  const findBomIdByName = (productName) => {
    const bom = bomProducts.find(b => b.productName === productName);
    return bom ? bom.bomId : null;
  };

  const handleAddProduct = () => {
    setEditedWorkOrder(prev => ({
      ...prev,
      items: [...(prev.items || []), {
        bomId: "",
        name: "",
        description: "",
        hsn: "",
        quantity: 0,
        unitPrice: 0,
        units: "",
        fromProducedStock: 0,
        producedProductId: "",
        isExisting: false
      }]
    }));
  };

  const checkSalesForProduct = async (bomId) => {
    try {
      const response = await axios.get(
        `${import.meta.env.VITE_API_URL}/workorder/check-sales-for-product-in-workorder/${workOrder.workOrderNumber}/${bomId}`
      );
      return response.data.hasSales;
    } catch (error) {
      console.error("Error checking sales for product:", error);
      return true;
    }
  };

  const handleRemoveProduct = async (index) => {
    if (editedWorkOrder.items.length <= 1) {
      toast.warn("At least one product is required");
      return;
    }

    const itemToRemove = editedWorkOrder.items[index];

    if (itemToRemove.isExisting && itemToRemove.bomId) {
      const hasSales = await checkSalesForProduct(itemToRemove.bomId);
      if (hasSales) {
        toast.error(`Cannot remove "${itemToRemove.name}" because it has associated sales in this work order`);
        return;
      }
    }

    setEditedWorkOrder(prev => ({
      ...prev,
      items: prev.items.filter((_, i) => i !== index)
    }));
  };

  const checkProductInventory = async (bomId, quantity) => {
    try {
      const bom = bomProducts.find(b => b.bomId === bomId);
      if (!bom) return { canProduce: false, message: "BOM not found" };

      const inventoryResponse = await axios.get(`${import.meta.env.VITE_API_URL}/inventory/get-inventory`);
      const inventoryItems = inventoryResponse.data.data || [];

      const requirements = bom.items.map(bomItem => {
        const totalNeeded = bomItem.requiredQty * quantity;
        const inventoryItem = inventoryItems.find(item => item.itemName === bomItem.itemName);
        const availableQty = inventoryItem ? inventoryItem.currentStock : 0;
        return {
          component: bomItem.itemName,
          totalNeeded,
          available: availableQty,
          isAvailable: availableQty >= totalNeeded
        };
      });

      const missingItems = requirements.filter(item => !item.isAvailable);
      if (missingItems.length > 0) {
        return {
          canProduce: false,
          message: "Insufficient inventory: " +
            missingItems.map(i => `${i.component} (Need ${i.totalNeeded}, Have ${i.available})`).join(", ")
        };
      }
      return { canProduce: true, message: "Inventory available" };
    } catch (error) {
      console.error("Error checking inventory:", error);
      return { canProduce: false, message: "Error checking inventory" };
    }
  };

  const validateForm = (values) => {
    const newErrors = {};
    if (values.items && Array.isArray(values.items)) {
      values.items.forEach((item, index) => {
        if (!item.quantity || item.quantity <= 0) {
          newErrors[`items.${index}.quantity`] = "Quantity must be greater than 0";
        }
        if (!item.unitPrice || item.unitPrice <= 0) {
          newErrors[`items.${index}.unitPrice`] = "Unit price must be greater than 0";
        }
        if (!item.bomId) {
          newErrors[`items.${index}.bomId`] = "Product selection is required";
        }
        if (!item.units) {
          newErrors[`items.${index}.units`] = "Unit selection is required";
        }
        if (item.fromProducedStock > item.quantity) {
          newErrors[`items.${index}.fromProducedStock`] = "Stock quantity cannot exceed total quantity";
        }

        const stockInfo = modalProducedStockInfo[item.bomId];
        if (stockInfo && item.fromProducedStock > (stockInfo.available + stockInfo.currentlyAllocated)) {
          newErrors[`items.${index}.fromProducedStock`] =
            `Only ${stockInfo.available + stockInfo.currentlyAllocated} units available in stock`;
        }
      });
    }
    return newErrors;
  };

  const handleCompanySelect = async (selectedOption) => {
    if (selectedOption) {
      const selectedCustomer = selectedOption.customerData;
      setEditedWorkOrder(prev => ({
        ...prev,
        receiver: {
          ...prev.receiver,
          companyName: selectedCustomer.companyName,
          name: selectedCustomer.customerName,
          gstin: selectedCustomer.gstNumber,
          address: selectedCustomer.address,
          address2: selectedCustomer.address2 || "",
          city: selectedCustomer.city,
          pincode: selectedCustomer.pincode,
          contact: selectedCustomer.contactNumber,
          email: selectedCustomer.email,
          customerId: selectedCustomer.customerId
        }
      }));

      await fetchConsigneeForCustomerModal(selectedCustomer.customerId);
    }
  };

  const handleConsigneeSelect = (selectedOption) => {
    if (selectedOption) {
      const { consigneeData, addressData } = selectedOption;

      setEditedWorkOrder(prev => ({
        ...prev,
        consignee: {
          companyName: consigneeData.companyName,
          name: consigneeData.name,
          gstin: consigneeData.gstin,
          contact: consigneeData.contact,
          email: consigneeData.email,
          address: addressData.address,
          address2: addressData.address2 || "",
          city: addressData.city,
          pincode: addressData.pincode
        }
      }));
    }
  };

  const copyReceiverToConsigneeModal = () => {
    setEditedWorkOrder(prev => ({
      ...prev,
      consignee: {
        companyName: prev.receiver?.companyName || "",
        name: prev.receiver?.name || "",
        gstin: prev.receiver?.gstin || "",
        address: prev.receiver?.address || "",
        address2: prev.receiver?.address2 || "",
        city: prev.receiver?.city || "",
        pincode: prev.receiver?.pincode || "",
        contact: prev.receiver?.contact || "",
        email: prev.receiver?.email || ""
      }
    }));
    toast.success("Consignee details copied from Receiver");
  };

  const handleItemSelect = async (selectedOption, index) => {
    if (selectedOption) {
      const selectedBOM = selectedOption.bomData;

      const updatedItems = [...editedWorkOrder.items];
      updatedItems[index] = {
        ...updatedItems[index],
        bomId: selectedBOM.bomId,
        name: selectedBOM.productName,
        description: selectedBOM.description,
        hsn: selectedBOM.hsnCode,
        units: selectedBOM.unit || ""
      };

      setEditedWorkOrder(prev => ({
        ...prev,
        items: updatedItems
      }));

      setErrors(prev => {
        const newErrors = { ...prev };
        delete newErrors[`items.${index}.bomId`];
        return newErrors;
      });

      try {
        const response = await axios.get(
          `${import.meta.env.VITE_API_URL}/workorder/check-produced-stock/${selectedBOM.bomId}`
        );
        const stockData = response.data.data;
        if (stockData.hasStock) {
          setModalProducedStockInfo(prev => ({
            ...prev,
            [selectedBOM.bomId]: {
              available: stockData.availableQuantity,
              producedProductId: stockData.producedProductId,
              currentlyAllocated: 0
            }
          }));
          setEditedWorkOrder(prev => {
            const newItems = [...prev.items];
            newItems[index].producedProductId = stockData.producedProductId;
            return { ...prev, items: newItems };
          });

          toast.info(
            `📦 ${stockData.availableQuantity} units available in stock for "${selectedBOM.productName}"`,
            { autoClose: 5000 }
          );
        }
      } catch (error) {
        console.error("Error fetching stock info:", error);
      }

      toast.info(
        `To make 1 ${selectedBOM.productName} you need: ${selectedBOM.items.map(i =>
          `${i.requiredQty} ${i.itemName}`
        ).join(", ")}`,
        { autoClose: false, closeOnClick: false }
      );
    }
  };

  const handleInputChange = (e, index, field) => {
    const { value } = e.target;
    const newItems = [...editedWorkOrder.items];
    newItems[index] = {
      ...newItems[index],
      [field]: field === 'quantity' || field === 'unitPrice' || field === 'fromProducedStock' ? Number(value) : value
    };

    if (field === 'quantity' && newItems[index].fromProducedStock > Number(value)) {
      newItems[index].fromProducedStock = Number(value);
    }
    if (field === 'fromProducedStock' && Number(value) > newItems[index].quantity) {
      newItems[index].fromProducedStock = newItems[index].quantity;
    }

    setEditedWorkOrder(prev => ({ ...prev, items: newItems }));
    const fieldErrors = validateForm({ ...editedWorkOrder, items: newItems });
    setErrors(prev => ({ ...prev, ...fieldErrors }));
  };

  const handleConsigneeChange = (field, value) => {
    setEditedWorkOrder(prev => ({
      ...prev,
      consignee: {
        ...prev.consignee,
        [field]: value
      }
    }));
  };

  const handleSave = async () => {
    setIsUpdating(true);

    for (const item of editedWorkOrder.items) {
      if (!item.bomId || item.quantity <= 0) continue;

      const originalItem = workOrder.items?.find(i => i.bomId === item.bomId);
      const originalStock = originalItem?.fromProducedStock || 0;
      const newStock = item.fromProducedStock || 0;
      const stockDiff = newStock - originalStock;

      if (stockDiff > 0) {
        const stockCheck = await checkProducedStockAvailability(
          item.bomId,
          newStock,
          item.producedProductId || originalItem?.producedProductId,
          originalStock
        );

        if (!stockCheck.available) {
          toast.error(`${item.name}: ${stockCheck.message}`);
          setIsUpdating(false);
          return;
        }
      }

      const originalManufactured = (originalItem?.quantity || 0) - originalStock;
      const newManufactured = (item.quantity || 0) - newStock;
      const manufacturedDiff = newManufactured - originalManufactured;

      if (manufacturedDiff > 0) {
        const inventoryCheck = await checkProductInventory(item.bomId, manufacturedDiff);
        if (!inventoryCheck.canProduce) {
          toast.error(`Cannot save: ${item.name} - ${inventoryCheck.message}`);
          setIsUpdating(false);
          return;
        }
      }
    }

    const formErrors = validateForm(editedWorkOrder);
    if (Object.keys(formErrors).length > 0) {
      setErrors(formErrors);
      Object.entries(formErrors).forEach(([key, error]) => {
        if (key.includes('bomId')) {
          toast.error(`Product selection is required for item ${parseInt(key.split('.')[1]) + 1}`);
        } else if (key.includes('fromProducedStock')) {
          toast.error(error);
        }
      });
      setIsUpdating(false);
      return;
    }

    try {
      await onUpdate(editedWorkOrder);
      setIsEditing(false);
      setErrors({});
    } catch (error) {
      console.error("Error updating work order:", error);
    } finally {
      setIsUpdating(false);
    }
  };

  const handleCancelConfirm = async (createdProducts) => {
    await onCancel(workOrder.workOrderNumber, createdProducts);
    setShowCancelModal(false);
    onClose();
  };

  if (!workOrder) return null;

  const calculateTotals = (items, receiverGST = "", taxSlab = 18) => {
    const subtotal = items.reduce((sum, item) => sum + (item.quantity || 0) * (item.unitPrice || 0), 0);
    const isIntraState = receiverGST?.startsWith("24");
    const taxRate = taxSlab;

    const cgst = isIntraState ? +(subtotal * (taxRate / 2 / 100)).toFixed(2) : 0;
    const sgst = isIntraState ? +(subtotal * (taxRate / 2 / 100)).toFixed(2) : 0;
    const igst = !isIntraState ? +(subtotal * (taxRate / 100)).toFixed(2) : 0;
    const total = +(subtotal + cgst + sgst + igst).toFixed(2);

    return { subtotal, cgst, sgst, igst, total };
  };

  const totals = calculateTotals(
    editedWorkOrder.items || workOrder.items,
    editedWorkOrder.receiver?.gstin || workOrder.receiver?.gstin,
    editedWorkOrder.taxSlab || workOrder.taxSlab || 18
  );

  return (
    <>
      <div className="wo-modal-overlay" onClick={onClose}>
        <div className="wo-modal-content" onClick={e => e.stopPropagation()}>
          <div className="wo-modal-header">
            <div className="wo-modal-title">Work Order: {workOrder.workOrderNumber}</div>
            <button className="wo-modal-close" onClick={onClose}>
              &times;
            </button>
          </div>

          <div className="wo-modal-body">
            <div className="wo-model-details-grid">
              <div className="wo-detail-row">
                <span className="wo-detail-label">Work Order No:</span>
                <span className="wo-detail-value">{workOrder.workOrderNumber}</span>
              </div>
              <div className="wo-detail-row">
                <span className="wo-detail-label">Date:</span>
                {isEditing ? (
                  <input
                    type="date"
                    name="workOrderDate"
                    value={editedWorkOrder.workOrderDate || ''}
                    onChange={(e) => setEditedWorkOrder(prev => ({ ...prev, workOrderDate: e.target.value }))}
                    className="wo-edit-input"
                  />
                ) : (
                  <span className="wo-detail-value">{workOrder.workOrderDate}</span>
                )}
              </div>
              {workOrder.poNumber && (
                <div className="wo-detail-row">
                  <span className="wo-detail-label">PO Number:</span>
                  <span className="wo-detail-value">{workOrder.poNumber}</span>
                </div>
              )}
              {workOrder.poDate && (
                <div className="wo-detail-row">
                  <span className="wo-detail-label">PO Date:</span>
                  <span className="wo-detail-value">{workOrder.poDate}</span>
                </div>
              )}

              <div className="wo-section-header">Receiver Details (Billed To)</div>
              <div className="wo-address-details-row">
                <div className="wo-detail-row">
                  <span className="wo-detail-label">Company Name:</span>
                  {isEditing ? (
                    <div className="wo-edit-field-container">
                      <Select
                        className="react-select-container"
                        classNamePrefix="react-select"
                        options={customers.map(customer => ({
                          value: customer.companyName,
                          label: customer.companyName,
                          customerData: customer
                        }))}
                        onChange={handleCompanySelect}
                        value={{
                          value: editedWorkOrder.receiver?.companyName,
                          label: editedWorkOrder.receiver?.companyName
                        }}
                        placeholder="Select Company"
                        isSearchable={true}
                        noOptionsMessage={() => "No companies found"}
                      />
                    </div>
                  ) : (
                    <span className="wo-detail-value">{workOrder.receiver?.companyName || 'N/A'}</span>
                  )}
                </div>
                <div className="wo-detail-row">
                  <span className="wo-detail-label">Name:</span>
                  <span className="wo-detail-value">{editedWorkOrder.receiver?.name || workOrder.receiver?.name}</span>
                </div>
                <div className="wo-detail-row">
                  <span className="wo-detail-label">GSTIN:</span>
                  <span className="wo-detail-value">{editedWorkOrder.receiver?.gstin || workOrder.receiver?.gstin}</span>
                </div>
              </div>
              <div className="wo-address-details-row">
                <div className="wo-detail-row">
                  <span className="wo-detail-label">Address:</span>
                  <span className="wo-detail-value">{editedWorkOrder.receiver?.address || workOrder.receiver?.address}</span>
                </div>
                <div className="wo-detail-row">
                  <span className="wo-detail-label">Address Line 2:</span>
                  <span className="wo-detail-value">{editedWorkOrder.receiver?.address2 || workOrder.receiver?.address2 || 'N/A'}</span>
                </div>
              </div>
              <div className="wo-address-details-row">
                <div className="wo-detail-row">
                  <span className="wo-detail-label">City:</span>
                  <span className="wo-detail-value">{editedWorkOrder.receiver?.city || workOrder.receiver?.city || "N/A"}</span>
                </div>
                <div className="wo-detail-row">
                  <span className="wo-detail-label">Pincode:</span>
                  <span className="wo-detail-value">{editedWorkOrder.receiver?.pincode || workOrder.receiver?.pincode || "N/A"}</span>
                </div>
              </div>
              <div className="wo-address-details-row">
                <div className="wo-detail-row">
                  <span className="wo-detail-label">Contact:</span>
                  <span className="wo-detail-value">{editedWorkOrder.receiver?.contact || workOrder.receiver?.contact || "N/A"}</span>
                </div>
                <div className="wo-detail-row">
                  <span className="wo-detail-label">Email:</span>
                  <span className="wo-detail-value">{editedWorkOrder.receiver?.email || workOrder.receiver?.email || "N/A"}</span>
                </div>
              </div>

              <div className="wo-section-header">
                Consignee Details (Shipped To)
                {isEditing && (
                  <button
                    type="button"
                    className="wo-copy-receiver-btn"
                    onClick={copyReceiverToConsigneeModal}
                  >
                    <FaCopy /> Same as Receiver
                  </button>
                )}
              </div>

              {isEditing ? (
                <>
                  <div className="wo-address-details-row">
                    <div className="wo-detail-row">
                      <span className="wo-detail-label">Company Name:</span>
                      <Select
                        className="react-select-container"
                        classNamePrefix="react-select"
                        options={modalConsigneeOptions}
                        onChange={handleConsigneeSelect}
                        value={modalConsigneeOptions.find(opt =>
                          opt.consigneeData?.companyName === editedWorkOrder.consignee?.companyName &&
                          opt.addressData?.address === editedWorkOrder.consignee?.address
                        ) || null}
                        placeholder="Select Consignee Address"
                        isSearchable={true}
                        noOptionsMessage={() => "No consignee addresses available"}
                      />
                    </div>
                    <div className="wo-detail-row">
                      <span className="wo-detail-label">Name:</span>
                      <input
                        type="text"
                        value={editedWorkOrder.consignee?.name || ''}
                        onChange={(e) => handleConsigneeChange('name', e.target.value)}
                        className="wo-edit-input"
                      />
                    </div>
                    <div className="wo-detail-row">
                      <span className="wo-detail-label">GSTIN:</span>
                      <input
                        type="text"
                        value={editedWorkOrder.consignee?.gstin || ''}
                        onChange={(e) => handleConsigneeChange('gstin', e.target.value)}
                        className="wo-edit-input"
                      />
                    </div>
                  </div>
                  <div className="wo-address-details-row">
                    <div className="wo-detail-row">
                      <span className="wo-detail-label">Address:</span>
                      <input
                        type="text"
                        value={editedWorkOrder.consignee?.address || ''}
                        onChange={(e) => handleConsigneeChange('address', e.target.value)}
                        className="wo-edit-input"
                      />
                    </div>
                    <div className="wo-detail-row">
                      <span className="wo-detail-label">Address Line 2:</span>
                      <input
                        type="text"
                        value={editedWorkOrder.consignee?.address2 || ''}
                        onChange={(e) => handleConsigneeChange('address2', e.target.value)}
                        className="wo-edit-input"
                      />
                    </div>
                  </div>
                  <div className="wo-address-details-row">
                    <div className="wo-detail-row">
                      <span className="wo-detail-label">City:</span>
                      <input
                        type="text"
                        value={editedWorkOrder.consignee?.city || ''}
                        onChange={(e) => handleConsigneeChange('city', e.target.value)}
                        className="wo-edit-input"
                      />
                    </div>
                    <div className="wo-detail-row">
                      <span className="wo-detail-label">Pincode:</span>
                      <input
                        type="text"
                        value={editedWorkOrder.consignee?.pincode || ''}
                        onChange={(e) => handleConsigneeChange('pincode', e.target.value)}
                        className="wo-edit-input"
                      />
                    </div>
                  </div>
                  <div className="wo-address-details-row">
                    <div className="wo-detail-row">
                      <span className="wo-detail-label">Contact:</span>
                      <input
                        type="text"
                        value={editedWorkOrder.consignee?.contact || ''}
                        onChange={(e) => handleConsigneeChange('contact', e.target.value)}
                        className="wo-edit-input"
                      />
                    </div>
                    <div className="wo-detail-row">
                      <span className="wo-detail-label">Email:</span>
                      <input
                        type="email"
                        value={editedWorkOrder.consignee?.email || ''}
                        onChange={(e) => handleConsigneeChange('email', e.target.value)}
                        className="wo-edit-input"
                      />
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <div className="wo-address-details-row">
                    <div className="wo-detail-row">
                      <span className="wo-detail-label">Company Name:</span>
                      <span className="wo-detail-value">{workOrder.consignee?.companyName || 'N/A'}</span>
                    </div>
                    <div className="wo-detail-row">
                      <span className="wo-detail-label">Name:</span>
                      <span className="wo-detail-value">{workOrder.consignee?.name || 'N/A'}</span>
                    </div>
                    <div className="wo-detail-row">
                      <span className="wo-detail-label">GSTIN:</span>
                      <span className="wo-detail-value">{workOrder.consignee?.gstin || 'N/A'}</span>
                    </div>
                  </div>
                  <div className="wo-address-details-row">
                    <div className="wo-detail-row">
                      <span className="wo-detail-label">Address:</span>
                      <span className="wo-detail-value">{workOrder.consignee?.address || 'N/A'}</span>
                    </div>
                    <div className="wo-detail-row">
                      <span className="wo-detail-label">Address Line 2:</span>
                      <span className="wo-detail-value">{workOrder.consignee?.address2 || 'N/A'}</span>
                    </div>
                  </div>
                  <div className="wo-address-details-row">
                    <div className="wo-detail-row">
                      <span className="wo-detail-label">City:</span>
                      <span className="wo-detail-value">{workOrder.consignee?.city || 'N/A'}</span>
                    </div>
                    <div className="wo-detail-row">
                      <span className="wo-detail-label">Pincode:</span>
                      <span className="wo-detail-value">{workOrder.consignee?.pincode || 'N/A'}</span>
                    </div>
                  </div>
                  <div className="wo-address-details-row">
                    <div className="wo-detail-row">
                      <span className="wo-detail-label">Contact:</span>
                      <span className="wo-detail-value">{workOrder.consignee?.contact || 'N/A'}</span>
                    </div>
                    <div className="wo-detail-row">
                      <span className="wo-detail-label">Email:</span>
                      <span className="wo-detail-value">{workOrder.consignee?.email || 'N/A'}</span>
                    </div>
                  </div>
                </>
              )}

              <div className="wo-section-header">Tax Information</div>
              <div className="wo-detail-row wo-tax-slab-row">
                <span className="wo-detail-label">Tax Slab:</span>
                {isEditing ? (
                  <select
                    value={editedWorkOrder.taxSlab || 18}
                    onChange={(e) => setEditedWorkOrder(prev => ({ ...prev, taxSlab: Number(e.target.value) }))}
                    className="wo-edit-input wo-tax-slab-select"
                  >
                    {TAX_SLABS.map((slab) => (
                      <option key={slab.value} value={slab.value}>
                        {slab.label}
                      </option>
                    ))}
                  </select>
                ) : (
                  <span className="wo-detail-value">{workOrder.taxSlab || 18}%</span>
                )}
              </div>

              <div className="wo-section-header">
                Products Ordered
                {isEditing && (
                  <button
                    className="wo-new-add-item-btn"
                    onClick={handleAddProduct}
                    type="button"
                  >
                    <FaPlus /> Add Product
                  </button>
                )}
              </div>
              <div className="wo-items-grid">
                {(editedWorkOrder.items || workOrder.items).map((item, index) => {
                  const stockInfo = modalProducedStockInfo[item.bomId];
                  const totalAvailable = stockInfo ? stockInfo.available + stockInfo.currentlyAllocated : 0;
                  const hasStock = stockInfo && stockInfo.available > 0;
                  const isExistingItem = item.isExisting === true;

                  return (
                    <div key={index} className="wo-item-card">
                      <div className="wo-item-header">
                        {isEditing ? (
                          <div className="wo-edit-field-container">
                            <Select
                              className="react-select-container"
                              classNamePrefix="react-select"
                              options={bomProducts
                                .filter(availableBOM =>
                                  !editedWorkOrder.items.some((selectedItem, selectedIndex) =>
                                    selectedIndex !== index &&
                                    selectedItem.bomId === availableBOM.bomId
                                  )
                                )
                                .map(bom => ({
                                  value: bom.bomId,
                                  label: bom.productName,
                                  bomData: bom
                                }))
                              }
                              onChange={(selectedOption) => handleItemSelect(selectedOption, index)}
                              value={item.bomId ? {
                                value: item.bomId,
                                label: item.name
                              } : null}
                              placeholder="Select Product"
                              isSearchable={true}
                              noOptionsMessage={() => "No products available"}
                              isDisabled={isExistingItem}
                            />
                            {errors[`items.${index}.bomId`] && (
                              <div className="wo-error-message">{errors[`items.${index}.bomId`]}</div>
                            )}
                          </div>
                        ) : (
                          <span className="wo-item-name">{item.name}</span>
                        )}
                        <span className="wo-item-hsn">HSN: {item.hsn || 'N/A'}</span>
                      </div>

                      <div className="wo-item-description">
                        <b><span>Description: </span></b> {item.description || 'No description'}
                      </div>

                      <div className="wo-item-details">
                        <div className="wo-editable-field">
                          <b><span>Total Qty: </span></b>
                          {isEditing ? (
                            <div className="wo-edit-field-container">
                              <input
                                type="number"
                                value={item.quantity}
                                onChange={(e) => handleInputChange(e, index, 'quantity')}
                                className={`wo-edit-input ${errors[`items.${index}.quantity`] ? 'error' : ''}`}
                                min={0}
                                step="0.01"
                              />
                              {errors[`items.${index}.quantity`] && (
                                <div className="wo-error-message">{errors[`items.${index}.quantity`]}</div>
                              )}
                            </div>
                          ) : (
                            <span>{item.quantity}</span>
                          )}
                          <span> {item.units}</span>
                        </div>

                        {isEditing && item.bomId && hasStock && (
                          <div className="wo-editable-field wo-stock-field">
                            <b><span>📦 From Stock: </span></b>
                            <div className="wo-edit-field-container">
                              <input
                                type="number"
                                value={item.fromProducedStock || 0}
                                onChange={(e) => handleInputChange(e, index, 'fromProducedStock')}
                                className={`wo-edit-input ${errors[`items.${index}.fromProducedStock`] ? 'error' : ''}`}
                                min={0}
                                max={item.quantity || 0}
                              />
                              {stockInfo && (
                                <small className="wo-stock-hint">
                                  Available: {totalAvailable} (Free: {stockInfo.available} + Allocated: {stockInfo.currentlyAllocated})
                                </small>
                              )}
                              {errors[`items.${index}.fromProducedStock`] && (
                                <div className="wo-error-message">{errors[`items.${index}.fromProducedStock`]}</div>
                              )}
                            </div>
                          </div>
                        )}

                        {!isEditing && (item.fromProducedStock > 0) && (
                          <div className="wo-editable-field">
                            <b><span>📦 From Stock: </span></b>
                            <span className="wo-stock-value">{item.fromProducedStock}</span>
                          </div>
                        )}

                        <div className="wo-editable-field wo-manufacture-field">
                          <b><span>🔧 To Manufacture: </span></b>
                          <span className="wo-manufacture-value">
                            {(item.quantity || 0) - (item.fromProducedStock || 0)}
                          </span>
                        </div>

                        <div className="wo-editable-field">
                          <b><span>Rate: ₹</span></b>
                          {isEditing ? (
                            <div className="wo-edit-field-container">
                              <input
                                type="number"
                                value={item.unitPrice}
                                onChange={(e) => handleInputChange(e, index, 'unitPrice')}
                                className={`wo-edit-input ${errors[`items.${index}.unitPrice`] ? 'error' : ''}`}
                                min="0.01"
                                step="0.01"
                              />
                              {errors[`items.${index}.unitPrice`] && (
                                <div className="wo-error-message">{errors[`items.${index}.unitPrice`]}</div>
                              )}
                            </div>
                          ) : (
                            <span>{item.unitPrice}</span>
                          )}
                        </div>
                        <div className="wo-editable-field">
                          <b><span>Units: </span></b>
                          {isEditing ? (
                            <div className="wo-edit-field-container">
                              <input
                                type="text"
                                value={item.units ? capitalizeFirstLetter(item.units) : 'N/A'}
                                readOnly
                                disabled
                                className="wo-readonly-field"
                                style={{
                                  backgroundColor: '#f5f5f5',
                                  border: '1px solid #ddd',
                                  padding: '8px 12px',
                                  borderRadius: '4px',
                                  width: '100%',
                                  cursor: 'not-allowed'
                                }}
                              />
                            </div>
                          ) : (
                            <span>{item.units ? capitalizeFirstLetter(item.units) : 'N/A'}</span>
                          )}
                        </div>

                        <b><span>Total: ₹{(item.quantity * item.unitPrice).toFixed(2)}</span></b>
                      </div>

                      {!isEditing && (item.fromProducedStock > 0) && (
                        <div className="wo-stock-indicator">
                          <FaBox /> {item.fromProducedStock} from stock |
                          <FaIndustry /> {(item.quantity || 0) - (item.fromProducedStock || 0)} to manufacture
                        </div>
                      )}

                      {isEditing && editedWorkOrder.items.length > 1 && (
                        <button
                          type="button"
                          className="wo-remove-product-btn"
                          onClick={() => handleRemoveProduct(index)}
                          title="Remove product"
                        >
                          <FaTrash />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="wo-section-header">Order Summary</div>
              <div className="wo-totals-section">
                <div className="wo-total-row">
                  <span>Subtotal:</span>
                  <span>₹{totals.subtotal.toFixed(2)}</span>
                </div>
                {totals.cgst > 0 && (
                  <div className="wo-total-row">
                    <span>CGST ({((editedWorkOrder.taxSlab || workOrder.taxSlab || 18) / 2)}%):</span>
                    <span>₹{totals.cgst.toFixed(2)}</span>
                  </div>
                )}
                {totals.sgst > 0 && (
                  <div className="wo-total-row">
                    <span>SGST ({((editedWorkOrder.taxSlab || workOrder.taxSlab || 18) / 2)}%):</span>
                    <span>₹{totals.sgst.toFixed(2)}</span>
                  </div>
                )}
                {totals.igst > 0 && (
                  <div className="wo-total-row">
                    <span>IGST {(editedWorkOrder.taxSlab || workOrder.taxSlab || 18)}%:</span>
                    <span>₹{totals.igst.toFixed(2)}</span>
                  </div>
                )}
                <div className="wo-total-row wo-grand-total">
                  <span>Total:</span>
                  <span>₹{totals.total.toFixed(2)}</span>
                </div>
              </div>
            </div>
          </div>

          <div className="wo-modal-footer">
            <button className="wo-export-btn" onClick={onExport}>
              <FaFileExport /> Export PDF
            </button>
            <button
              className={`wo-update-btn ${isEditing ? 'wo-save-btn' : ''}`}
              onClick={isEditing ? handleSave : () => setIsEditing(true)}
              disabled={isUpdating}
            >
              {isUpdating ? (
                <>
                  <div className="wo-button-loader"></div>
                  Saving...
                </>
              ) : isEditing ? (
                "Save Changes"
              ) : (
                "Update"
              )}
            </button>
            <button
              className="wo-cancel-wo-btn"
              onClick={() => setShowCancelModal(true)}
              title="Cancel Work Order"
            >
              <FaBan /> Cancel
            </button>
            <button
              className="wo-delete-btn"
              onClick={() => setShowDeleteConfirm(true)}
            >
              <FaTrash /> Delete
            </button>
          </div>
        </div>

        {showDeleteConfirm && (
          <div className="wo-confirm-dialog-overlay">
            <div className="wo-confirm-dialog">
              <h3>Confirm Deletion</h3>
              <p>Are you sure you want to delete {workOrder.workOrderNumber}? This action cannot be undone. This will restore the inventory items to stock.</p>
              <div className="wo-confirm-buttons">
                <button
                  className="wo-confirm-cancel"
                  onClick={() => setShowDeleteConfirm(false)}
                >
                  Cancel
                </button>
                <button
                  className="wo-confirm-delete"
                  onClick={() => {
                    onDelete(workOrder.workOrderNumber);
                    setShowDeleteConfirm(false);
                  }}
                >
                  Delete
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      <CancelWorkOrderModal
        isOpen={showCancelModal}
        onClose={() => setShowCancelModal(false)}
        workOrder={workOrder}
        onConfirm={handleCancelConfirm}
      />
    </>
  );
};