import React, { useState, useEffect, useMemo } from "react";
import { Formik, Form, Field, ErrorMessage, FieldArray } from "formik";
import * as Yup from "yup";
import { toast, ToastContainer } from "react-toastify";
import {
  FaUser, FaEnvelope, FaPhone, FaMapMarkerAlt,
  FaIdCard, FaPlus, FaFileExport, FaFileExcel, FaSearch,
  FaEdit, FaSave, FaTrash, FaTruck, FaBuilding, FaTimes, FaCopy
} from "react-icons/fa";
import html2pdf from "html2pdf.js";
import * as XLSX from "xlsx";
import Navbar from "../../Components/Sidebar/Navbar";
import "../Form/Form.scss";
import "./Customer.scss";
import "react-toastify/dist/ReactToastify.css";

const Customer = () => {
  const [showForm, setShowForm] = useState(false);
  const [customers, setCustomers] = useState([]);
  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [showConsigneeForm, setShowConsigneeForm] = useState(false);

  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(9);

  // Character counter states for form
  const [addressCharCount, setAddressCharCount] = useState(0);
  const [address2CharCount, setAddress2CharCount] = useState(0);

  const [isSubmitting, setIsSubmitting] = useState(false);


  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  // Debounce logic
  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedSearch(searchTerm.trim().toLowerCase());
      setCurrentPage(1);
    }, 300);
    return () => clearTimeout(handler);
  }, [searchTerm]);

  // Fetch customers
  useEffect(() => {
    const fetchCustomers = async () => {
      try {
        const response = await fetch(
          `${import.meta.env.VITE_API_URL}/customer/get-customers`
        );
        const data = await response.json();

        const sortedData = data.sort((a, b) => {
          const dateA = a.createdAt
            ? new Date(a.createdAt)
            : new Date(a._id.getTimestamp());
          const dateB = b.createdAt
            ? new Date(b.createdAt)
            : new Date(b._id.getTimestamp());
          return dateB - dateA;
        });

        setCustomers(sortedData);
      } catch (err) {
        console.error("Error fetching customers:", err);
        toast.error("Failed to fetch customers");
      }
    };
    fetchCustomers();
  }, []);

  // Filtered customers
  const filteredCustomers = useMemo(() => {
    if (!debouncedSearch) return customers;

    return customers.filter((cust) => {
      return (
        cust.customerName?.toLowerCase().includes(debouncedSearch) ||
        cust.gstNumber?.toLowerCase().includes(debouncedSearch) ||
        cust.email?.toLowerCase().includes(debouncedSearch) ||
        cust.companyName?.toLowerCase().includes(debouncedSearch) ||
        cust.contactNumber?.toLowerCase().includes(debouncedSearch) ||
        cust.address?.toLowerCase().includes(debouncedSearch) ||
        cust.address2?.toLowerCase().includes(debouncedSearch)
      );
    });
  }, [debouncedSearch, customers]);

  const paginatedCustomers = useMemo(() => {
    if (debouncedSearch) return filteredCustomers;
    const startIndex = (currentPage - 1) * itemsPerPage;
    return filteredCustomers.slice(0, startIndex + itemsPerPage);
  }, [filteredCustomers, currentPage, itemsPerPage, debouncedSearch]);

  const hasMoreCustomers = useMemo(() => {
    return debouncedSearch ? false : currentPage * itemsPerPage < filteredCustomers.length;
  }, [currentPage, itemsPerPage, filteredCustomers.length, debouncedSearch]);

  const loadMoreCustomers = () => {
    setCurrentPage(prev => prev + 1);
  };

  const selectCustomer = (customerId) => {
    setSelectedCustomer((prev) => (prev === customerId ? null : customerId));
  };

  const exportAsPdf = () => {
    if (!selectedCustomer) {
      toast.warning("Please select a customer first");
      return;
    }

    const customer = customers.find((c) => c.customerId === selectedCustomer);

    const content = `
  <div style="font-family: 'Arial', sans-serif; padding: 30px; background: #fff; max-width: 800px; margin: 0 auto;">
    <div style="text-align: center; margin-bottom: 30px;">
      <h1 style="color: #3f3f91; margin: 0; font-size: 28px; font-weight: bold;">Customer Details</h1>
      <div style="height: 3px; background: linear-gradient(90deg, #3f3f91, #6a6ac5); width: 100px; margin: 10px auto;"></div>
    </div>
    
    <div style="border: 2px solid #3f3f91; border-radius: 10px; overflow: hidden; box-shadow: 0 5px 15px rgba(0,0,0,0.1);">
      <div style="background: #3f3f91; padding: 15px; color: white;">
        <h2 style="margin: 0; font-size: 22px;">${customer.customerName || 'N/A'}</h2>
        <p style="margin: 5px 0 0 0; opacity: 0.9;">${customer.companyName || 'N/A'}</p>
      </div>
      
      <div style="padding: 25px;">
        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 20px; margin-bottom: 20px;">
          <div>
            <h3 style="color: #3f3f91; margin: 0 0 15px 0; font-size: 18px; border-bottom: 1px solid #eee; padding-bottom: 8px;">Contact Information</h3>
            
            <div style="margin-bottom: 12px;">
              <div style="font-weight: bold; color: #555; margin-bottom: 4px;">Primary Email</div>
              <div>${customer.email || 'N/A'}</div>
            </div>
            
            ${customer.email2 ? `
            <div style="margin-bottom: 12px;">
              <div style="font-weight: bold; color: #555; margin-bottom: 4px;">Secondary Email</div>
              <div>${customer.email2}</div>
            </div>
            ` : ''}
            
            ${customer.email3 ? `
            <div style="margin-bottom: 12px;">
              <div style="font-weight: bold; color: #555; margin-bottom: 4px;">Tertiary Email</div>
              <div>${customer.email3}</div>
            </div>
            ` : ''}
            
            <div style="margin-bottom: 12px;">
              <div style="font-weight: bold; color: #555; margin-bottom: 4px;">Primary Contact</div>
              <div>${customer.contactNumber || 'N/A'}</div>
            </div>
            
            ${customer.contactNumber2 ? `
            <div style="margin-bottom: 12px;">
              <div style="font-weight: bold; color: #555; margin-bottom: 4px;">Secondary Contact</div>
              <div>${customer.contactNumber2}</div>
            </div>
            ` : ''}
            
            ${customer.contactNumber3 ? `
            <div style="margin-bottom: 12px;">
              <div style="font-weight: bold; color: #555; margin-bottom: 4px;">Tertiary Contact</div>
              <div>${customer.contactNumber3}</div>
            </div>
            ` : ''}
          </div>
          
          <div>
            <h3 style="color: #3f3f91; margin: 0 0 15px 0; font-size: 18px; border-bottom: 1px solid #eee; padding-bottom: 8px;">Company Details</h3>
            
            <div style="margin-bottom: 12px;">
              <div style="font-weight: bold; color: #555; margin-bottom: 4px;">GST Number</div>
              <div>${customer.gstNumber || 'N/A'}</div>
            </div>
            
            <div style="margin-bottom: 12px;">
              <div style="font-weight: bold; color: #555; margin-bottom: 4px;">Address Line 1</div>
              <div>${customer.address || 'N/A'}</div>
            </div>
            
            ${customer.address2 ? `
            <div style="margin-bottom: 12px;">
              <div style="font-weight: bold; color: #555; margin-bottom: 4px;">Address Line 2</div>
              <div>${customer.address2}</div>
            </div>
            ` : ''}
            
            <div style="margin-bottom: 12px;">
              <div style="font-weight: bold; color: #555; margin-bottom: 4px;">City</div>
              <div>${customer.city || 'N/A'}</div>
            </div>
            
            <div style="margin-bottom: 12px;">
              <div style="font-weight: bold; color: #555; margin-bottom: 4px;">Pincode</div>
              <div>${customer.pincode || 'N/A'}</div>
            </div>
            
            <div style="margin-bottom: 12px;">
              <div style="font-weight: bold; color: #555; margin-bottom: 4px;">Created Date</div>
              <div>${new Date(customer.createdAt || customer._id?.getTimestamp()).toLocaleDateString()}</div>
            </div>
          </div>
        </div>
        
        <div style="background: #f9f9f9; padding: 15px; border-radius: 8px; text-align: center; margin-top: 20px; border: 1px dashed #ddd;">
          <div style="font-style: italic; color: #777;">Generated on ${new Date().toLocaleDateString()}</div>
        </div>
      </div>
    </div>
  </div>`;

    const opt = {
      margin: 10,
      filename: `${customer.customerName}_details.pdf`,
      image: { type: "jpeg", quality: 1 },
      html2canvas: { scale: 3 },
      jsPDF: { unit: "mm", format: "a4", orientation: "portrait" },
    };

    html2pdf().from(content).set(opt).save();
  };

  const exportAllAsExcel = () => {
    const dataToExport = filteredCustomers.length > 0 ? filteredCustomers : customers;

    if (dataToExport.length === 0) {
      toast.warning("No customers to export");
      return;
    }

    const worksheet = XLSX.utils.json_to_sheet(
      dataToExport.map((customer) => ({
        Name: customer.customerName,
        "Company Name": customer.companyName,
        "GST No.": customer.gstNumber,
        "Primary Email": customer.email,
        "Secondary Email": customer.email2,
        "Tertiary Email": customer.email3,
        "Primary Contact": customer.contactNumber,
        "Secondary Contact": customer.contactNumber2,
        "Tertiary Contact": customer.contactNumber3,
        "Address Line 1": customer.address,
        "Address Line 2": customer.address2,
        "City": customer.city,
        "Pincode": customer.pincode,
      }))
    );

    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Customers");

    const fileName = debouncedSearch ? "filtered_customers.xlsx" : "all_customers.xlsx";
    XLSX.writeFile(workbook, fileName);
  };

  const initialValues = {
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
    consignee: {
      companyName: "",
      name: "",
      gstin: "",
      contact: "",
      email: "",
      addresses: []
    }
  };

  const validationSchema = Yup.object({
    customerName: Yup.string()
      .required("Customer Name is required"),
    email: Yup.string()
      .email("Invalid email")
      .required("Primary Email is required"),
    contactNumber: Yup.string()
      .required("Primary Contact is required")
      .matches(/^[0-9]+$/, "Must be only digits")
      .min(10, "Must be exactly 10 digits")
      .max(10, "Must be exactly 10 digits"),
    gstNumber: Yup.string()
      .required("GST Number is required")
      .matches(/^[0-9A-Za-z]*$/, "Only alphanumeric characters allowed")
      .length(15, "GST number must be exactly 15 characters"),
    address: Yup.string()
      .required("Address is required")
      .max(80, "Address cannot exceed 80 characters"),
    address2: Yup.string()
      .max(80, "Address cannot exceed 80 characters"),
    city: Yup.string()
      .required("City is required")
      .matches(/^[a-zA-Z\s]*$/, "City cannot contain numbers"),
    pincode: Yup.string()
      .required("Pincode is required")
      .matches(/^[0-9]{6}$/, "Pincode must be exactly 6 digits"),
    companyName: Yup.string(),
    email2: Yup.string().email("Invalid email"),
    email3: Yup.string().email("Invalid email"),
    contactNumber2: Yup.string()
      .matches(/^[0-9]*$/, "Must be only digits")
      .min(10, "Must be exactly 10 digits")
      .max(10, "Must be exactly 10 digits"),
    contactNumber3: Yup.string()
      .matches(/^[0-9]*$/, "Must be only digits")
      .min(10, "Must be exactly 10 digits")
      .max(10, "Must be exactly 10 digits"),
    consignee: Yup.object({
      companyName: Yup.string(),
      name: Yup.string(),
      gstin: Yup.string()
        .length(15, "GSTIN must be exactly 15 characters"),
      contact: Yup.string()
        .matches(/^[0-9]*$/, "Must be only digits")
        .min(10, "Must be exactly 10 digits")
        .max(10, "Must be exactly 10 digits"),
      email: Yup.string().email("Invalid email"),
      addresses: Yup.array().of(
        Yup.object({
          address: Yup.string().max(80, "Address cannot exceed 80 characters"),
          address2: Yup.string().max(80, "Address cannot exceed 80 characters"),
          city: Yup.string().matches(/^[a-zA-Z\s]*$/, "City cannot contain numbers"),
          pincode: Yup.string().matches(/^[0-9]{6}$/, "Pincode must be exactly 6 digits")
        })
      )
    })
  });

  // Function to copy customer details to consignee
  const copyCustomerToConsignee = (values, setFieldValue) => {
    setFieldValue('consignee.companyName', values.companyName || '');
    setFieldValue('consignee.name', values.customerName || '');
    setFieldValue('consignee.email', values.email || '');
    setFieldValue('consignee.contact', values.contactNumber || '');
    setFieldValue('consignee.gstin', values.gstNumber || '');

    // Add customer address as first consignee address if not already exists
    if (values.consignee.addresses.length === 0) {
      const newAddress = {
        address: values.address || '',
        address2: values.address2 || '',
        city: values.city || '',
        pincode: values.pincode || ''
      };
      setFieldValue('consignee.addresses', [newAddress]);
    }

    toast.success("Customer details copied to Consignee!");
  };

  const handleSubmit = async (values, { resetForm, setFieldError }) => {
    // 👇 PREVENT MULTIPLE CLICKS
    if (isSubmitting) return;

    // 👇 START LOADING
    setIsSubmitting(true);

    try {
      // If consignee form is not shown or consignee is empty, create default consignee
      let submitValues = { ...values };

      if (!showConsigneeForm || !values.consignee.companyName) {
        submitValues.consignee = {
          companyName: values.companyName || "",
          name: values.customerName || "",
          gstin: values.gstNumber || "",
          contact: values.contactNumber || "",
          email: values.email || "",
          addresses: [{
            address: values.address || "",
            address2: values.address2 || "",
            city: values.city || "",
            pincode: values.pincode || ""
          }]
        };
      }

      const response = await fetch(
        `${import.meta.env.VITE_API_URL}/customer/create-customer`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(submitValues),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        if (data.field === "email") {
          const errorMessage = "Customer with this email already exists";
          setFieldError("email", errorMessage);
          toast.error(errorMessage);
        } else {
          throw new Error(data.message || "Failed to add customer");
        }
        return;
      }

      const savedCustomer = data;
      setCustomers((prev) => [savedCustomer, ...prev]);
      toast.success("Customer added successfully!");
      resetForm();
      setShowForm(false);
      setShowConsigneeForm(false);
      setAddressCharCount(0);
      setAddress2CharCount(0);
    } catch (error) {
      console.error("Error adding customer:", error);
      toast.error(error.message || "Error creating customer");
    } finally {
      // 👇 STOP LOADING (ALWAYS HAPPENS - SUCCESS OR ERROR)
      setIsSubmitting(false);
    }
  };


  const handleUpdateCustomer = async (updatedCustomer) => {
    try {
      const customerId = updatedCustomer.customerId;
      const dataToSend = { ...updatedCustomer };
      delete dataToSend.createdAt;
      delete dataToSend.updatedAt;

      const response = await fetch(
        `${import.meta.env.VITE_API_URL}/customer/update-customer/${customerId}`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(dataToSend),
        }
      );

      if (!response.ok) {
        throw new Error("Failed to update customer");
      }

      const data = await response.json();
      setCustomers(prev =>
        prev.map(cust =>
          cust.customerId === updatedCustomer.customerId ? data : cust
        )
      );
      toast.success("Customer updated successfully!");
    } catch (error) {
      console.error("Error updating customer:", error);
      toast.error(error.message || "Error updating customer");
    }
  };

  const handleDeleteCustomer = async (customerId) => {
    try {
      const response = await fetch(
        `${import.meta.env.VITE_API_URL}/customer/delete-customer/${customerId}`,
        {
          method: "DELETE",
        }
      );

      if (!response.ok) {
        throw new Error("Failed to delete customer");
      }

      setCustomers(prev =>
        prev.filter(cust => cust.customerId !== customerId)
      );
      setSelectedCustomer(null);
      toast.success("Customer deleted successfully!");
    } catch (error) {
      console.error("Error deleting customer:", error);
      toast.error(error.message || "Error deleting customer");
    }
  };

  // Consignee Modal Component
  const ConsigneeModal = ({ customer, onClose }) => {
    const [consignee, setConsignee] = useState(null);
    const [loading, setLoading] = useState(true);
    const [isEditingDetails, setIsEditingDetails] = useState(false);
    const [editedDetails, setEditedDetails] = useState({});
    const [showAddressForm, setShowAddressForm] = useState(false);
    const [editingAddress, setEditingAddress] = useState(null);
    const [addressForm, setAddressForm] = useState({
      address: "",
      address2: "",
      city: "",
      pincode: ""
    });

    useEffect(() => {
      fetchConsignee();
    }, [customer]);

    const fetchConsignee = async () => {
      try {
        const response = await fetch(
          `${import.meta.env.VITE_API_URL}/customer/get-consignee/${customer.customerId}`
        );
        if (response.ok) {
          const data = await response.json();
          setConsignee(data);
          setEditedDetails({
            companyName: data.companyName || "",
            name: data.name || "",
            gstin: data.gstin || "",
            contact: data.contact || "",
            email: data.email || ""
          });
        }
      } catch (error) {
        console.error("Error fetching consignee:", error);
      } finally {
        setLoading(false);
      }
    };

    const handleUpdateDetails = async () => {
      try {
        const response = await fetch(
          `${import.meta.env.VITE_API_URL}/customer/update-consignee-details/${customer.customerId}`,
          {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(editedDetails)
          }
        );
        if (response.ok) {
          const data = await response.json();
          setConsignee(data);
          setIsEditingDetails(false);
          toast.success("Consignee details updated successfully!");
        }
      } catch (error) {
        console.error("Error updating consignee details:", error);
        toast.error("Failed to update consignee details");
      }
    };

    const handleAddAddress = async () => {
      try {
        const response = await fetch(
          `${import.meta.env.VITE_API_URL}/customer/add-consignee-address/${customer.customerId}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(addressForm)
          }
        );
        if (response.ok) {
          const data = await response.json();
          setConsignee(data);
          setShowAddressForm(false);
          setAddressForm({ address: "", address2: "", city: "", pincode: "" });
          toast.success("Address added successfully!");
        }
      } catch (error) {
        console.error("Error adding address:", error);
        toast.error("Failed to add address");
      }
    };

    const handleUpdateAddress = async () => {
      try {
        const response = await fetch(
          `${import.meta.env.VITE_API_URL}/customer/update-consignee-address/${customer.customerId}/${editingAddress.addressId}`,
          {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(addressForm)
          }
        );
        if (response.ok) {
          const data = await response.json();
          setConsignee(data);
          setEditingAddress(null);
          setShowAddressForm(false);
          setAddressForm({ address: "", address2: "", city: "", pincode: "" });
          toast.success("Address updated successfully!");
        }
      } catch (error) {
        console.error("Error updating address:", error);
        toast.error("Failed to update address");
      }
    };

    const handleDeleteAddress = async (addressId) => {
      if (!window.confirm("Are you sure you want to delete this address?")) return;

      try {
        const response = await fetch(
          `${import.meta.env.VITE_API_URL}/customer/delete-consignee-address/${customer.customerId}/${addressId}`,
          { method: "DELETE" }
        );
        if (response.ok) {
          const data = await response.json();
          setConsignee(data);
          toast.success("Address deleted successfully!");
        }
      } catch (error) {
        console.error("Error deleting address:", error);
        toast.error("Failed to delete address");
      }
    };

    const openEditAddress = (addr) => {
      setEditingAddress(addr);
      setAddressForm({
        address: addr.address || "",
        address2: addr.address2 || "",
        city: addr.city || "",
        pincode: addr.pincode || ""
      });
      setShowAddressForm(true);
    };

    if (loading) {
      return (
        <div className="modal-overlay" onClick={onClose}>
          <div className="modal-content consignee-modal" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <div className="modal-title">Consignee Details</div>
              <button className="modal-close" onClick={onClose}>&times;</button>
            </div>
            <div className="modal-body loading">Loading...</div>
          </div>
        </div>
      );
    }

    return (
      <div className="modal-overlay" onClick={onClose}>
        <div className="modal-content consignee-modal" onClick={e => e.stopPropagation()}>
          <div className="modal-header">
            <div className="modal-title">
              <FaTruck style={{ marginRight: "8px" }} />
              Consignee Details - {customer.customerName}
            </div>
            <button className="modal-close" onClick={onClose}>&times;</button>
          </div>

          <div className="modal-body">
            {/* Fixed Details Section */}
            <div className="consignee-section">
              <div className="section-header">
                <h3><FaBuilding /> Consignee Information</h3>
                {!isEditingDetails ? (
                  <button className="edit-btn-small" onClick={() => setIsEditingDetails(true)}>
                    <FaEdit /> Edit
                  </button>
                ) : (
                  <div className="edit-actions">
                    <button className="save-btn-small" onClick={handleUpdateDetails}>
                      <FaSave /> Save
                    </button>
                    <button className="cancel-btn-small" onClick={() => {
                      setIsEditingDetails(false);
                      setEditedDetails({
                        companyName: consignee?.companyName || "",
                        name: consignee?.name || "",
                        gstin: consignee?.gstin || "",
                        contact: consignee?.contact || "",
                        email: consignee?.email || ""
                      });
                    }}>
                      <FaTimes /> Cancel
                    </button>
                  </div>
                )}
              </div>

              <div className="details-grid">
                <div className="detail-item">
                  <label>Company Name</label>
                  {isEditingDetails ? (
                    <input
                      type="text"
                      value={editedDetails.companyName}
                      onChange={(e) => setEditedDetails({ ...editedDetails, companyName: e.target.value })}
                    />
                  ) : (
                    <span>{consignee?.companyName || "N/A"}</span>
                  )}
                </div>
                <div className="detail-item">
                  <label>Contact Person</label>
                  {isEditingDetails ? (
                    <input
                      type="text"
                      value={editedDetails.name}
                      onChange={(e) => setEditedDetails({ ...editedDetails, name: e.target.value })}
                    />
                  ) : (
                    <span>{consignee?.name || "N/A"}</span>
                  )}
                </div>
                <div className="detail-item">
                  <label>GSTIN</label>
                  {isEditingDetails ? (
                    <input
                      type="text"
                      value={editedDetails.gstin}
                      onChange={(e) => setEditedDetails({ ...editedDetails, gstin: e.target.value })}
                    />
                  ) : (
                    <span>{consignee?.gstin || "N/A"}</span>
                  )}
                </div>
                <div className="detail-item">
                  <label>Contact Number</label>
                  {isEditingDetails ? (
                    <input
                      type="text"
                      value={editedDetails.contact}
                      onChange={(e) => setEditedDetails({ ...editedDetails, contact: e.target.value })}
                    />
                  ) : (
                    <span>{consignee?.contact || "N/A"}</span>
                  )}
                </div>
                <div className="detail-item">
                  <label>Email</label>
                  {isEditingDetails ? (
                    <input
                      type="email"
                      value={editedDetails.email}
                      onChange={(e) => setEditedDetails({ ...editedDetails, email: e.target.value })}
                    />
                  ) : (
                    <span>{consignee?.email || "N/A"}</span>
                  )}
                </div>
              </div>
            </div>

            {/* Addresses Section */}
            <div className="consignee-section">
              <div className="section-header">
                <h3><FaMapMarkerAlt /> Shipping Addresses</h3>
                {!showAddressForm && (
                  <button className="add-btn-small" onClick={() => setShowAddressForm(true)}>
                    <FaPlus /> Add Address
                  </button>
                )}
              </div>

              {/* Address Form */}
              {showAddressForm && (
                <div className="address-form">
                  <h4>{editingAddress ? "Edit Address" : "Add New Address"}</h4>
                  <div className="form-grid">
                    <div className="form-group full-width">
                      <label>Address Line 1 *</label>
                      <textarea
                        rows="2"
                        value={addressForm.address}
                        onChange={(e) => setAddressForm({ ...addressForm, address: e.target.value })}
                        maxLength="80"
                      />
                      <div className="char-counter">{addressForm.address.length}/80</div>
                    </div>
                    <div className="form-group full-width">
                      <label>Address Line 2</label>
                      <textarea
                        rows="2"
                        value={addressForm.address2}
                        onChange={(e) => setAddressForm({ ...addressForm, address2: e.target.value })}
                        maxLength="80"
                      />
                      <div className="char-counter">{addressForm.address2.length}/80</div>
                    </div>
                    <div className="form-group">
                      <label>City *</label>
                      <input
                        type="text"
                        value={addressForm.city}
                        onChange={(e) => setAddressForm({ ...addressForm, city: e.target.value })}
                      />
                    </div>
                    <div className="form-group">
                      <label>Pincode *</label>
                      <input
                        type="text"
                        value={addressForm.pincode}
                        onChange={(e) => setAddressForm({ ...addressForm, pincode: e.target.value })}
                        maxLength="6"
                      />
                    </div>
                  </div>
                  <div className="form-actions">
                    <button className="save-btn" onClick={editingAddress ? handleUpdateAddress : handleAddAddress}>
                      {editingAddress ? "Update Address" : "Add Address"}
                    </button>
                    <button className="cancel-btn" onClick={() => {
                      setShowAddressForm(false);
                      setEditingAddress(null);
                      setAddressForm({ address: "", address2: "", city: "", pincode: "" });
                    }}>
                      Cancel
                    </button>
                  </div>
                </div>
              )}

              {/* Addresses List */}
              <div className="addresses-list">
                {consignee?.addresses && consignee.addresses.length > 0 ? (
                  consignee.addresses.map((addr, index) => (
                    <div key={addr.addressId || index} className="address-card">
                      <div className="address-content">
                        <div className="address-line">{addr.address}</div>
                        {addr.address2 && <div className="address-line">{addr.address2}</div>}
                        <div className="address-line">{addr.city} - {addr.pincode}</div>
                      </div>
                      <div className="address-actions">
                        <button className="icon-btn edit" onClick={() => openEditAddress(addr)}>
                          <FaEdit />
                        </button>
                        <button className="icon-btn delete" onClick={() => handleDeleteAddress(addr.addressId)}>
                          <FaTrash />
                        </button>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="no-addresses">No shipping addresses added yet.</div>
                )}
              </div>
            </div>
          </div>

          <div className="modal-footer">
            <button className="close-btn" onClick={onClose}>Close</button>
          </div>
        </div>
      </div>
    );
  };

  const CustomerModal = ({ customer, onClose, onExport, onUpdate, onDelete }) => {
    const [isEditing, setIsEditing] = useState(false);
    const [editedCustomer, setEditedCustomer] = useState({});
    const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
    const [errors, setErrors] = useState({});
    const [modalAddressCount, setModalAddressCount] = useState(0);
    const [modalAddress2Count, setModalAddress2Count] = useState(0);
    const [showConsigneeModal, setShowConsigneeModal] = useState(false);

    useEffect(() => {
      document.body.style.overflow = 'hidden';
      return () => {
        document.body.style.overflow = 'auto';
      };
    }, []);

    useEffect(() => {
      if (customer) {
        setEditedCustomer({ ...customer });
        setErrors({});
        setModalAddressCount(customer.address?.length || 0);
        setModalAddress2Count(customer.address2?.length || 0);
      }
    }, [customer]);

    const validateForm = (values) => {
      const newErrors = {};

      if (!values.customerName) newErrors.customerName = "Customer Name is required";
      else if (!/^[a-zA-Z\s]*$/.test(values.customerName)) newErrors.customerName = "Customer Name cannot contain numbers";

      if (values.companyName && !/^[a-zA-Z\s]*$/.test(values.companyName))
        newErrors.companyName = "Company Name cannot contain numbers";

      if (!values.email) newErrors.email = "Primary Email is required";
      else if (!/^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i.test(values.email))
        newErrors.email = "Invalid email address";

      if (!values.contactNumber) newErrors.contactNumber = "Primary Contact is required";
      else if (!/^[0-9]+$/.test(values.contactNumber)) newErrors.contactNumber = "Must be only digits";
      else if (values.contactNumber.length !== 10) newErrors.contactNumber = "Must be exactly 10 digits";

      if (!values.gstNumber) newErrors.gstNumber = "GST Number is required";
      else if (values.gstNumber.length !== 15) newErrors.gstNumber = "GST number must be exactly 15 characters";

      if (!values.address) newErrors.address = "Address is required";
      else if (values.address.length > 80) newErrors.address = "Address cannot exceed 80 characters";

      if (values.address2 && values.address2.length > 80) newErrors.address2 = "Address cannot exceed 80 characters";

      if (!values.city) newErrors.city = "City is required";
      else if (!/^[a-zA-Z\s]*$/.test(values.city)) newErrors.city = "City cannot contain numbers";

      if (!values.pincode) newErrors.pincode = "Pincode is required";
      else if (!/^[0-9]{6}$/.test(values.pincode)) newErrors.pincode = "Pincode must be exactly 6 digits";

      if (values.email2 && !/^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i.test(values.email2))
        newErrors.email2 = "Invalid email address";

      if (values.email3 && !/^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i.test(values.email3))
        newErrors.email3 = "Invalid email address";

      if (values.contactNumber2 && !/^[0-9]*$/.test(values.contactNumber2))
        newErrors.contactNumber2 = "Must be only digits";
      else if (values.contactNumber2 && values.contactNumber2.length !== 10)
        newErrors.contactNumber2 = "Must be exactly 10 digits";

      if (values.contactNumber3 && !/^[0-9]*$/.test(values.contactNumber3))
        newErrors.contactNumber3 = "Must be only digits";
      else if (values.contactNumber3 && values.contactNumber3.length !== 10)
        newErrors.contactNumber3 = "Must be exactly 10 digits";

      return newErrors;
    };

    const handleInputChange = (e) => {
      const { name, value } = e.target;

      if (name === 'address' && value.length > 80) return;
      if (name === 'address2' && value.length > 80) return;

      setEditedCustomer(prev => ({ ...prev, [name]: value }));

      if (name === 'address') setModalAddressCount(value.length);
      if (name === 'address2') setModalAddress2Count(value.length);

      const fieldErrors = validateForm({ ...editedCustomer, [name]: value });
      setErrors(prev => ({ ...prev, [name]: fieldErrors[name] }));
    };

    const handleSave = async () => {
      const formErrors = validateForm(editedCustomer);
      if (Object.keys(formErrors).length > 0) {
        setErrors(formErrors);
        toast.error("Please fix the errors before saving");
        return;
      }

      try {
        await onUpdate(editedCustomer);
        setIsEditing(false);
        setErrors({});
      } catch (error) {
        console.error("Error updating customer:", error);
      }
    };

    if (!customer) return null;

    return (
      <>
        <div className="modal-overlay" onClick={onClose}>
          <div className="modal-content" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <div className="modal-title">
                {isEditing ? "Edit Customer" : `Customer Details: ${customer.customerName}`}
              </div>
              <button className="modal-close" onClick={onClose}>
                &times;
              </button>
            </div>

            <div className="modal-body">
              <div className="wo-details-grid">
                <div className="detail-row">
                  <span className="detail-label">Customer Name *</span>
                  {isEditing ? (
                    <div className="edit-field-container">
                      <input
                        type="text"
                        name="customerName"
                        value={editedCustomer.customerName || ''}
                        onChange={handleInputChange}
                        className={`edit-input ${errors.customerName ? 'error' : ''}`}
                      />
                      {errors.customerName && <div className="error-message">{errors.customerName}</div>}
                    </div>
                  ) : (
                    <span className="detail-value">{customer.customerName}</span>
                  )}
                </div>

                <div className="detail-row">
                  <span className="detail-label">Company Name</span>
                  {isEditing ? (
                    <div className="edit-field-container">
                      <input
                        type="text"
                        name="companyName"
                        value={editedCustomer.companyName || ''}
                        onChange={handleInputChange}
                        className="edit-input"
                      />
                    </div>
                  ) : (
                    <span className="detail-value">{customer.companyName || 'N/A'}</span>
                  )}
                </div>

                <div className="detail-row">
                  <span className="detail-label">GST Number *</span>
                  {isEditing ? (
                    <div className="edit-field-container">
                      <input
                        type="text"
                        name="gstNumber"
                        value={editedCustomer.gstNumber || ''}
                        onChange={handleInputChange}
                        className={`edit-input ${errors.gstNumber ? 'error' : ''}`}
                      />
                      {errors.gstNumber && <div className="error-message">{errors.gstNumber}</div>}
                    </div>
                  ) : (
                    <span className="detail-value">{customer.gstNumber || 'N/A'}</span>
                  )}
                </div>

                <div className="detail-row">
                  <span className="detail-label">Primary Email *</span>
                  {isEditing ? (
                    <div className="edit-field-container">
                      <input
                        type="email"
                        name="email"
                        value={editedCustomer.email || ''}
                        onChange={handleInputChange}
                        className={`edit-input ${errors.email ? 'error' : ''}`}
                      />
                      {errors.email && <div className="error-message">{errors.email}</div>}
                    </div>
                  ) : (
                    <span className="detail-value">{customer.email || 'N/A'}</span>
                  )}
                </div>

                <div className="detail-row">
                  <span className="detail-label">Secondary Email</span>
                  {isEditing ? (
                    <div className="edit-field-container">
                      <input
                        type="email"
                        name="email2"
                        value={editedCustomer.email2 || ''}
                        onChange={handleInputChange}
                        className={`edit-input ${errors.email2 ? 'error' : ''}`}
                      />
                      {errors.email2 && <div className="error-message">{errors.email2}</div>}
                    </div>
                  ) : (
                    <span className="detail-value">{customer.email2 || 'N/A'}</span>
                  )}
                </div>

                <div className="detail-row">
                  <span className="detail-label">Tertiary Email</span>
                  {isEditing ? (
                    <div className="edit-field-container">
                      <input
                        type="email"
                        name="email3"
                        value={editedCustomer.email3 || ''}
                        onChange={handleInputChange}
                        className={`edit-input ${errors.email3 ? 'error' : ''}`}
                      />
                      {errors.email3 && <div className="error-message">{errors.email3}</div>}
                    </div>
                  ) : (
                    <span className="detail-value">{customer.email3 || 'N/A'}</span>
                  )}
                </div>

                <div className="detail-row">
                  <span className="detail-label">Primary Contact *</span>
                  {isEditing ? (
                    <div className="edit-field-container">
                      <input
                        type="text"
                        name="contactNumber"
                        value={editedCustomer.contactNumber || ''}
                        onChange={handleInputChange}
                        className={`edit-input ${errors.contactNumber ? 'error' : ''}`}
                      />
                      {errors.contactNumber && <div className="error-message">{errors.contactNumber}</div>}
                    </div>
                  ) : (
                    <span className="detail-value">{customer.contactNumber || 'N/A'}</span>
                  )}
                </div>

                <div className="detail-row">
                  <span className="detail-label">Secondary Contact</span>
                  {isEditing ? (
                    <div className="edit-field-container">
                      <input
                        type="text"
                        name="contactNumber2"
                        value={editedCustomer.contactNumber2 || ''}
                        onChange={handleInputChange}
                        className={`edit-input ${errors.contactNumber2 ? 'error' : ''}`}
                      />
                      {errors.contactNumber2 && <div className="error-message">{errors.contactNumber2}</div>}
                    </div>
                  ) : (
                    <span className="detail-value">{customer.contactNumber2 || 'N/A'}</span>
                  )}
                </div>

                <div className="detail-row">
                  <span className="detail-label">Tertiary Contact</span>
                  {isEditing ? (
                    <div className="edit-field-container">
                      <input
                        type="text"
                        name="contactNumber3"
                        value={editedCustomer.contactNumber3 || ''}
                        onChange={handleInputChange}
                        className={`edit-input ${errors.contactNumber3 ? 'error' : ''}`}
                      />
                      {errors.contactNumber3 && <div className="error-message">{errors.contactNumber3}</div>}
                    </div>
                  ) : (
                    <span className="detail-value">{customer.contactNumber3 || 'N/A'}</span>
                  )}
                </div>

                <div className="detail-row">
                  <span className="detail-label">Address Line 1 *</span>
                  {isEditing ? (
                    <div className="edit-field-container">
                      <textarea
                        name="address"
                        value={editedCustomer.address || ''}
                        onChange={handleInputChange}
                        className={`edit-textarea ${errors.address ? 'error' : ''}`}
                        rows="3"
                        maxLength="80"
                      />
                      <div className="char-counter">{modalAddressCount}/80 characters</div>
                      {errors.address && <div className="error-message">{errors.address}</div>}
                    </div>
                  ) : (
                    <span className="detail-value">{customer.address || 'N/A'}</span>
                  )}
                </div>

                <div className="detail-row">
                  <span className="detail-label">Address Line 2</span>
                  {isEditing ? (
                    <div className="edit-field-container">
                      <textarea
                        name="address2"
                        value={editedCustomer.address2 || ''}
                        onChange={handleInputChange}
                        className={`edit-textarea ${errors.address2 ? 'error' : ''}`}
                        rows="3"
                        maxLength="80"
                      />
                      <div className="char-counter">{modalAddress2Count}/80 characters</div>
                      {errors.address2 && <div className="error-message">{errors.address2}</div>}
                    </div>
                  ) : (
                    <span className="detail-value">{customer.address2 || 'N/A'}</span>
                  )}
                </div>

                <div className="detail-row">
                  <span className="detail-label">City *</span>
                  {isEditing ? (
                    <div className="edit-field-container">
                      <input
                        type="text"
                        name="city"
                        value={editedCustomer.city || ''}
                        onChange={handleInputChange}
                        className={`edit-input ${errors.city ? 'error' : ''}`}
                      />
                      {errors.city && <div className="error-message">{errors.city}</div>}
                    </div>
                  ) : (
                    <span className="detail-value">{customer.city || 'N/A'}</span>
                  )}
                </div>

                <div className="detail-row">
                  <span className="detail-label">Pincode *</span>
                  {isEditing ? (
                    <div className="edit-field-container">
                      <input
                        type="text"
                        name="pincode"
                        value={editedCustomer.pincode || ''}
                        onChange={handleInputChange}
                        className={`edit-input ${errors.pincode ? 'error' : ''}`}
                      />
                      {errors.pincode && <div className="error-message">{errors.pincode}</div>}
                    </div>
                  ) : (
                    <span className="detail-value">{customer.pincode || 'N/A'}</span>
                  )}
                </div>

                <div className="detail-row">
                  <span className="detail-label">Created At:</span>
                  <span className="detail-value">
                    {new Date(customer.createdAt || customer._id?.getTimestamp()).toLocaleDateString()}
                  </span>
                </div>
              </div>

              {/* Consignee Button - MOVED TO BOTTOM */}
              <div className="consignee-quick-access">
                <button className="consignee-access-btn" onClick={() => setShowConsigneeModal(true)}>
                  <FaTruck /> Manage Consignee (Ship To) Addresses
                </button>
              </div>
            </div>

            <div className="modal-footer">
              <button className="export-btn" onClick={onExport}>
                <FaFileExport /> Export as PDF
              </button>
              <button
                className={`update-btn ${isEditing ? 'save-btn' : ''}`}
                onClick={isEditing ? handleSave : () => setIsEditing(true)}
              >
                {isEditing ? <FaSave /> : <FaEdit />}
                {isEditing ? "Save Changes" : "Update"}
              </button>
              <button
                className="delete-btn"
                onClick={() => setShowDeleteConfirm(true)}
              >
                <FaTrash /> Delete
              </button>
            </div>
          </div>

          {showDeleteConfirm && (
            <div className="confirm-dialog-overlay">
              <div className="confirm-dialog">
                <h3>Confirm Deletion</h3>
                <p>Are you sure you want to delete {customer.customerName}? This action cannot be undone.</p>
                <div className="confirm-buttons">
                  <button
                    className="confirm-cancel"
                    onClick={() => setShowDeleteConfirm(false)}
                  >
                    Cancel
                  </button>
                  <button
                    className="confirm-delete"
                    onClick={() => {
                      onDelete(customer.customerId);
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

        {showConsigneeModal && (
          <ConsigneeModal
            customer={customer}
            onClose={() => setShowConsigneeModal(false)}
          />
        )}
      </>
    );
  };

  return (
    <Navbar>
      <ToastContainer position="top-center" autoClose={3000} />
      <div className="main">
        <div className="page-header">
          <h2>Customer List</h2>
          <div className="right-section">
            <div className="search-container">
              <FaSearch className="search-icon" />
              <input
                type="text"
                placeholder="Search Customers..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
            <div className="action-buttons-group">
              <button className="export-all-btn" onClick={exportAllAsExcel}>
                <FaFileExcel /> Export All
              </button>
              <button className="add-btn" onClick={() => setShowForm(!showForm)}>
                <FaPlus /> {showForm ? "Close" : "Add Customer"}
              </button>
            </div>
          </div>
        </div>

        {showForm && (
          <div className="form-container premium">
            <h2>Add Customer</h2>
            <Formik
              initialValues={initialValues}
              validationSchema={validationSchema}
              onSubmit={handleSubmit}
            >
              {({ values, setFieldValue }) => (
                <Form>
                  <div className="form-row">
                    <div className="form-field">
                      <label><FaUser /> Customer Name *</label>
                      <Field name="customerName" type="text" />
                      <ErrorMessage name="customerName" component="div" className="error" />
                    </div>
                    <div className="form-field">
                      <label><FaIdCard /> Company Name</label>
                      <Field name="companyName" type="text" />
                    </div>
                  </div>

                  <div className="form-row email-contact-row">
                    <div className="form-field">
                      <label><FaEnvelope /> Primary Email *</label>
                      <Field name="email" type="email" />
                      <ErrorMessage name="email" component="div" className="error" />
                    </div>
                    <div className="form-field">
                      <label><FaPhone /> Primary Contact *</label>
                      <Field name="contactNumber" type="text" />
                      <ErrorMessage name="contactNumber" component="div" className="error" />
                    </div>
                  </div>

                  <div className="form-row email-contact-row">
                    <div className="form-field">
                      <label><FaEnvelope /> Secondary Email</label>
                      <Field name="email2" type="email" />
                      <ErrorMessage name="email2" component="div" className="error" />
                    </div>
                    <div className="form-field">
                      <label><FaPhone /> Secondary Contact</label>
                      <Field name="contactNumber2" type="text" />
                      <ErrorMessage name="contactNumber2" component="div" className="error" />
                    </div>
                  </div>

                  <div className="form-row email-contact-row">
                    <div className="form-field">
                      <label><FaEnvelope /> Tertiary Email</label>
                      <Field name="email3" type="email" />
                      <ErrorMessage name="email3" component="div" className="error" />
                    </div>
                    <div className="form-field">
                      <label><FaPhone /> Tertiary Contact</label>
                      <Field name="contactNumber3" type="text" />
                      <ErrorMessage name="contactNumber3" component="div" className="error" />
                    </div>
                  </div>

                  <div className="email-fields-group">
                    <div className="form-field">
                      <label><FaEnvelope /> Primary Email *</label>
                      <Field name="email" type="email" />
                      <ErrorMessage name="email" component="div" className="error" />
                    </div>
                    <div className="form-field">
                      <label><FaEnvelope /> Secondary Email</label>
                      <Field name="email2" type="email" />
                      <ErrorMessage name="email2" component="div" className="error" />
                    </div>
                    <div className="form-field">
                      <label><FaEnvelope /> Tertiary Email</label>
                      <Field name="email3" type="email" />
                      <ErrorMessage name="email3" component="div" className="error" />
                    </div>
                  </div>

                  <div className="contact-fields-group">
                    <div className="form-field">
                      <label><FaPhone /> Primary Contact *</label>
                      <Field name="contactNumber" type="text" />
                      <ErrorMessage name="contactNumber" component="div" className="error" />
                    </div>
                    <div className="form-field">
                      <label><FaPhone /> Secondary Contact</label>
                      <Field name="contactNumber2" type="text" />
                      <ErrorMessage name="contactNumber2" component="div" className="error" />
                    </div>
                    <div className="form-field">
                      <label><FaPhone /> Tertiary Contact</label>
                      <Field name="contactNumber3" type="text" />
                      <ErrorMessage name="contactNumber3" component="div" className="error" />
                    </div>
                  </div>

                  <div className="form-row">
                    <div className="form-field">
                      <label><FaIdCard /> GST Number *</label>
                      <Field name="gstNumber" type="text" />
                      <ErrorMessage name="gstNumber" component="div" className="error" />
                    </div>
                  </div>

                  <div className="form-row">
                    <div className="form-field">
                      <label><FaMapMarkerAlt /> Address Line 1 *</label>
                      <Field name="address">
                        {({ field }) => (
                          <div>
                            <textarea
                              {...field}
                              rows="3"
                              maxLength="80"
                              onChange={(e) => {
                                const value = e.target.value;
                                if (value.length <= 80) {
                                  setFieldValue('address', value);
                                  setAddressCharCount(value.length);
                                }
                              }}
                            />
                            <div className="char-counter">{addressCharCount}/80 characters</div>
                          </div>
                        )}
                      </Field>
                      <ErrorMessage name="address" component="div" className="error" />
                    </div>

                    <div className="form-field">
                      <label><FaMapMarkerAlt /> Address Line 2</label>
                      <Field name="address2">
                        {({ field }) => (
                          <div>
                            <textarea
                              {...field}
                              rows="3"
                              maxLength="80"
                              onChange={(e) => {
                                const value = e.target.value;
                                if (value.length <= 80) {
                                  setFieldValue('address2', value);
                                  setAddress2CharCount(value.length);
                                }
                              }}
                            />
                            <div className="char-counter">{address2CharCount}/80 characters</div>
                          </div>
                        )}
                      </Field>
                      <ErrorMessage name="address2" component="div" className="error" />
                    </div>
                  </div>

                  <div className="form-row">
                    <div className="form-field">
                      <label><FaMapMarkerAlt /> City *</label>
                      <Field name="city" type="text" />
                      <ErrorMessage name="city" component="div" className="error" />
                    </div>

                    <div className="form-field">
                      <label><FaMapMarkerAlt /> Pincode *</label>
                      <Field name="pincode" type="text" />
                      <ErrorMessage name="pincode" component="div" className="error" />
                    </div>
                  </div>

                  {/* Consignee Section Toggle */}
                  <div className="consignee-toggle-section">
                    <button
                      type="button"
                      className="consignee-toggle-btn"
                      onClick={() => setShowConsigneeForm(!showConsigneeForm)}
                    >
                      <FaTruck /> {showConsigneeForm ? "Hide" : "Add"} Consignee (Ship To) Details
                    </button>
                  </div>

                  {/* Copy Customer Details Button - Only show when consignee form is open */}
                  {showConsigneeForm && (
                    <div className="copy-consignee-section">
                      <button
                        type="button"
                        className="copy-consignee-btn"
                        onClick={() => copyCustomerToConsignee(values, setFieldValue)}
                      >
                        <FaCopy /> Copy Customer Details to Consignee
                      </button>
                    </div>
                  )}

                  {/* Consignee Form */}
                  {showConsigneeForm && (
                    <div className="consignee-form-section">
                      <h3><FaTruck /> Consignee Information</h3>

                      <div className="form-row">
                        <div className="form-field">
                          <label><FaBuilding /> Company Name</label>
                          <Field name="consignee.companyName" type="text" />
                        </div>
                        <div className="form-field">
                          <label><FaUser /> Contact Person</label>
                          <Field name="consignee.name" type="text" />
                        </div>
                      </div>

                      <div className="form-row">
                        <div className="form-field">
                          <label><FaIdCard /> GSTIN</label>
                          <Field name="consignee.gstin" type="text" maxLength="15" />
                          <ErrorMessage name="consignee.gstin" component="div" className="error" />
                        </div>
                      </div>

                      <div className="form-row">
                        <div className="form-field">
                          <label><FaPhone /> Contact Number</label>
                          <Field name="consignee.contact" type="text" maxLength="10" />
                          <ErrorMessage name="consignee.contact" component="div" className="error" />
                        </div>
                        <div className="form-field">
                          <label><FaEnvelope /> Email</label>
                          <Field name="consignee.email" type="email" />
                          <ErrorMessage name="consignee.email" component="div" className="error" />
                        </div>
                      </div>

                      {/* Multiple Addresses for Consignee */}
                      <div className="consignee-addresses-section">
                        <h4><FaMapMarkerAlt /> Shipping Addresses</h4>
                        <FieldArray name="consignee.addresses">
                          {({ push, remove, form }) => (
                            <div>
                              {form.values.consignee.addresses.map((address, index) => (
                                <div key={index} className="consignee-address-item">
                                  <div className="address-header">
                                    <span>Address {index + 1}</span>
                                    <button type="button" className="remove-address-btn" onClick={() => remove(index)}>
                                      <FaTimes />
                                    </button>
                                  </div>
                                  <div className="form-row">
                                    <div className="form-field">
                                      <label>Address Line 1</label>
                                      <Field name={`consignee.addresses.${index}.address`}>
                                        {({ field }) => (
                                          <div>
                                            <textarea {...field} rows="2" maxLength="80" />
                                            <div className="char-counter">{field.value?.length || 0}/80</div>
                                          </div>
                                        )}
                                      </Field>
                                    </div>
                                    <div className="form-field">
                                      <label>Address Line 2</label>
                                      <Field name={`consignee.addresses.${index}.address2`}>
                                        {({ field }) => (
                                          <div>
                                            <textarea {...field} rows="2" maxLength="80" />
                                            <div className="char-counter">{field.value?.length || 0}/80</div>
                                          </div>
                                        )}
                                      </Field>
                                    </div>
                                  </div>
                                  <div className="form-row">
                                    <div className="form-field">
                                      <label>City</label>
                                      <Field name={`consignee.addresses.${index}.city`} type="text" />
                                    </div>
                                    <div className="form-field">
                                      <label>Pincode</label>
                                      <Field name={`consignee.addresses.${index}.pincode`} type="text" maxLength="6" />
                                    </div>
                                  </div>
                                </div>
                              ))}
                              <button
                                type="button"
                                className="add-address-btn"
                                onClick={() => push({ address: "", address2: "", city: "", pincode: "" })}
                              >
                                <FaPlus /> Add Shipping Address
                              </button>
                            </div>
                          )}
                        </FieldArray>
                      </div>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={isSubmitting}
                    style={{
                      opacity: isSubmitting ? 0.6 : 1,
                      cursor: isSubmitting ? 'not-allowed' : 'pointer'
                    }}
                  >
                    {isSubmitting ? 'Submitting...' : 'Submit'}
                  </button>
                </Form>
              )}
            </Formik>
          </div>
        )}

        <div className="data-table">
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Company</th>
                <th>GST No.</th>
                <th>Email</th>
                <th>Contact</th>
                <th>Address</th>
              </tr>
            </thead>
            <tbody>
              {paginatedCustomers.map((cust, index) => (
                <tr
                  key={cust.customerId || index}
                  className={
                    selectedCustomer === cust.customerId ? "selected" : ""
                  }
                  onClick={() => selectCustomer(cust.customerId)}
                >
                  <td>{cust.customerName}</td>
                  <td>{cust.companyName}</td>
                  <td>{cust.gstNumber}</td>
                  <td>{cust.email}</td>
                  <td>{cust.contactNumber}</td>
                  <td>{cust.address}</td>
                </tr>
              ))}
            </tbody>
          </table>

          {hasMoreCustomers && (
            <div className="load-more-container">
              <button className="load-more-btn" onClick={loadMoreCustomers}>
                Load More
              </button>
            </div>
          )}
        </div>

        {selectedCustomer && (
          <CustomerModal
            customer={customers.find(c => c.customerId === selectedCustomer)}
            onClose={() => setSelectedCustomer(null)}
            onExport={exportAsPdf}
            onUpdate={handleUpdateCustomer}
            onDelete={handleDeleteCustomer}
          />
        )}
      </div>
    </Navbar>
  );
};

export default Customer;