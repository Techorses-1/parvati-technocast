import React, { useState, useEffect, useMemo, useRef } from "react";
import { Formik, Form, Field, FieldArray, ErrorMessage } from "formik";
import * as Yup from "yup";
import { toast, ToastContainer } from "react-toastify";
import { FaPlus, FaFileExport, FaFileExcel, FaSearch, FaTrash, FaEdit, FaSave, FaUserPlus } from "react-icons/fa";
import Navbar from "../../Components/Sidebar/Navbar";
import html2pdf from "html2pdf.js";
import PurchaseOrderPrint from "./PurchaseOrderPrint";
import "react-toastify/dist/ReactToastify.css";
import "./PurchaseOrder.scss";
import axios from "axios";
import * as XLSX from 'xlsx';
import Select from 'react-select';

const TAX_SLABS = [
    { label: '0.1%', value: 0.1 },
    { label: '1%', value: 1 },
    { label: '5%', value: 5 },
    { label: '12%', value: 12 },
    { label: '18%', value: 18 },
    { label: '28%', value: 28 },
];

// Terms and conditions text
const TERMS_CONDITIONS = `
All orders are subject to acceptance by the seller.
Prices are subject to change without notice.
`;

// Static addresses
const CONSIGNEE_ADDRESS = "Vadodara - 391760, Gujarat (India)";
const DELIVERY_ADDRESS = "Vadodara - 391760, Gujarat (India)";

// Vendor creation modal component
const AddVendorModal = ({ isOpen, onClose, onVendorCreated, vendors }) => {
    const [formData, setFormData] = useState({
        companyName: "",
        vendorName: "",
        gstNumber: "",
        email: "",
        email2: "",
        email3: "",
        contactNumber: "",
        contactNumber2: "",
        contactNumber3: "",
        address: "",
    });
    const [errors, setErrors] = useState({});
    const [isSubmitting, setIsSubmitting] = useState(false);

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

        if (!values.companyName) newErrors.companyName = "Company Name is required";
        if (!values.vendorName) newErrors.vendorName = "Contact Person is required";

        if (!values.gstNumber) newErrors.gstNumber = "GST Number is required";
        else if (!/^[0-9A-Z]+$/.test(values.gstNumber)) newErrors.gstNumber = "GST Number must contain only uppercase letters and digits";
        else if (values.gstNumber.length !== 15) newErrors.gstNumber = "GST number must be exactly 15 characters";

        if (!values.email) newErrors.email = "Primary Email is required";
        else if (!/^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i.test(values.email)) newErrors.email = "Invalid email address";

        if (!values.contactNumber) newErrors.contactNumber = "Primary Contact is required";
        else if (!/^[0-9]+$/.test(values.contactNumber)) newErrors.contactNumber = "Must be only digits";
        else if (values.contactNumber.length !== 10) newErrors.contactNumber = "Must be exactly 10 digits";

        if (!values.address) newErrors.address = "Address is required";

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
        setFormData(prev => ({ ...prev, [name]: value }));

        const fieldErrors = validateForm({ ...formData, [name]: value });
        setErrors(prev => ({ ...prev, [name]: fieldErrors[name] }));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

        const formErrors = validateForm(formData);
        if (Object.keys(formErrors).length > 0) {
            setErrors(formErrors);
            toast.error("Please fix the errors before submitting");
            return;
        }

        setIsSubmitting(true);
        try {
            const response = await axios.post(
                `${import.meta.env.VITE_API_URL}/vendors/create-vendors`,
                formData
            );

            toast.success("Vendor created successfully!");
            onVendorCreated(response.data);
            onClose();
            setFormData({
                companyName: "",
                vendorName: "",
                gstNumber: "",
                email: "",
                email2: "",
                email3: "",
                contactNumber: "",
                contactNumber2: "",
                contactNumber3: "",
                address: "",
            });
            setErrors({});
        } catch (error) {
            if (error.response && error.response.data.field === "email") {
                setErrors(prev => ({ ...prev, email: "Vendor with this email already exists" }));
                toast.error("Vendor with this email already exists");
            } else {
                console.error("Error creating vendor:", error);
                toast.error(error.response?.data?.message || "Failed to create vendor");
            }
        } finally {
            setIsSubmitting(false);
        }
    };

    if (!isOpen) return null;

    return (
        <div className="modal-overlay" onClick={onClose}>
            <div className="modal-content" onClick={e => e.stopPropagation()}>
                <div className="modal-header">
                    <div className="modal-title">Add New Vendor</div>
                    <button className="modal-close" onClick={onClose}>&times;</button>
                </div>

                <form onSubmit={handleSubmit}>
                    <div className="modal-body">
                        <div className="wo-details-grid">
                            <div className="detail-row">
                                <span className="detail-label">Company Name *</span>
                                <input
                                    type="text"
                                    name="companyName"
                                    value={formData.companyName}
                                    onChange={handleChange}
                                    className={errors.companyName ? "error" : ""}
                                />
                                {errors.companyName && <div className="error-message">{errors.companyName}</div>}
                            </div>

                            <div className="detail-row">
                                <span className="detail-label">Contact Person *</span>
                                <input
                                    type="text"
                                    name="vendorName"
                                    value={formData.vendorName}
                                    onChange={handleChange}
                                    className={errors.vendorName ? "error" : ""}
                                />
                                {errors.vendorName && <div className="error-message">{errors.vendorName}</div>}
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
                                <span className="detail-label">Address *</span>
                                <textarea
                                    name="address"
                                    value={formData.address}
                                    onChange={handleChange}
                                    rows="3"
                                    className={errors.address ? "error" : ""}
                                />
                                {errors.address && <div className="error-message">{errors.address}</div>}
                            </div>
                        </div>
                    </div>

                    <div className="modal-footer">
                        <button type="button" className="cancel-btn" onClick={onClose}>
                            Cancel
                        </button>
                        <button type="submit" className="submit-btn" disabled={isSubmitting}>
                            {isSubmitting ? "Creating..." : "Create Vendor"}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};

const PurchaseOrder = () => {
    const [showForm, setShowForm] = useState(false);
    const [orders, setOrders] = useState([]);
    const [selectedPO, setSelectedPO] = useState(null);
    const [gstType, setGstType] = useState("intra");
    const [vendors, setVendors] = useState([]);
    const [items, setItems] = useState([]);
    const [isLoading, setIsLoading] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [searchTerm, setSearchTerm] = useState("");
    const [debouncedSearch, setDebouncedSearch] = useState("");
    const [showAddVendorModal, setShowAddVendorModal] = useState(false);
    const [currentPage, setCurrentPage] = useState(1);
    const [itemsPerPage, setItemsPerPage] = useState(11);

    // useRef to hold setFieldValue from Formik so AddVendorModal can use it
    const formikSetFieldValueRef = useRef(null);

    useEffect(() => {
        const checkForPreSelectedItem = () => {
            const preSelectedItem = localStorage.getItem('preSelectedItem');
            if (preSelectedItem) {
                try {
                    setShowForm(true);
                } catch (error) {
                    console.error("Error checking pre-selected item:", error);
                    localStorage.removeItem('preSelectedItem');
                }
            }
        };
        checkForPreSelectedItem();
    }, []);

    const getInitialValues = () => {
        const preSelectedItem = localStorage.getItem('preSelectedItem');
        let initialItems = [{ name: "", description: "", hsn: "", qty: "", rate: "", unit: "", itemId: "" }];

        if (preSelectedItem) {
            try {
                const item = JSON.parse(preSelectedItem);
                initialItems = [{
                    name: item.itemName || "",
                    description: item.description || "",
                    hsn: item.hsnCode || "",
                    unit: item.unit || "",
                    itemId: item.itemId || "",
                    rate: item.rate || "",
                    qty: item.qty || "",
                }];
                localStorage.removeItem('preSelectedItem');
            } catch (error) {
                console.error("Error parsing pre-selected item:", error);
                localStorage.removeItem('preSelectedItem');
            }
        }

        return {
            ownerGST: "24AAAFF2....",
            ownerPAN: "AAAFF29...",
            companyName: "",
            vendorId: "",
            vendorName: "",
            vendorGST: "",
            vendorAddress: "",
            vendorContact: "",
            vendorEmail: "",
            shipName: "",
            shipCompany: "MANUFACTURING",
            shipPhone: "",
            consigneeAddress: CONSIGNEE_ADDRESS,
            deliveryAddress: DELIVERY_ADDRESS,
            extraNote: "",
            includeTerms: false,
            poNumber: "",
            date: new Date().toISOString().slice(0, 10),
            discount: 0,
            taxSlab: "",
            items: initialItems,
        };
    };

    useEffect(() => {
        window.scrollTo(0, 0);
    }, []);

    useEffect(() => {
        const handler = setTimeout(() => {
            setDebouncedSearch(searchTerm.trim().toLowerCase());
            setCurrentPage(1);
        }, 300);
        return () => clearTimeout(handler);
    }, [searchTerm]);

    const fetchData = async () => {
        setIsLoading(true);
        try {
            const vendorsRes = await axios.get(`${import.meta.env.VITE_API_URL}/vendors/get-vendors`);
            const sortedVendors = vendorsRes.data.sort((a, b) =>
                new Date(b.createdAt || b.date || Date.now()) - new Date(a.createdAt || a.date || Date.now())
            );
            setVendors(sortedVendors);

            const itemsRes = await axios.get(`${import.meta.env.VITE_API_URL}/items/get-items`);
            const sortedItems = itemsRes.data.sort((a, b) =>
                new Date(b.createdAt || b.date || Date.now()) - new Date(a.createdAt || a.date || Date.now())
            );
            setItems(sortedItems);

            const poRes = await axios.get(`${import.meta.env.VITE_API_URL}/po/get-pos`);
            const sortedOrders = poRes.data.data.sort((a, b) => {
                const extractNumber = (poNumber) => {
                    const numMatch = poNumber.match(/\d+/);
                    return numMatch ? parseInt(numMatch[0]) : 0;
                };
                const aNum = extractNumber(a.poNumber);
                const bNum = extractNumber(b.poNumber);
                return bNum - aNum;
            });
            setOrders(sortedOrders);
        } catch (error) {
            toast.error("Failed to fetch data");
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        fetchData();
    }, []);

    // handleVendorCreated now uses formikSetFieldValueRef.current
    const handleVendorCreated = (newVendor) => {
        // Add the new vendor to the vendors list
        setVendors(prev => [newVendor, ...prev]);

        // Get setFieldValue from the ref
        const setFieldValue = formikSetFieldValueRef.current;

        if (setFieldValue) {
            setFieldValue("companyName", newVendor.companyName);
            setFieldValue("vendorName", newVendor.vendorName);
            setFieldValue("vendorGST", newVendor.gstNumber);
            setFieldValue("vendorAddress", newVendor.address);
            setFieldValue("vendorContact", newVendor.contactNumber);
            setFieldValue("vendorEmail", newVendor.email);
            setFieldValue("vendorId", newVendor.vendorId);

            // Update GST type based on vendor's GSTIN
            if (newVendor.gstNumber && newVendor.gstNumber.length >= 2) {
                const stateCode = newVendor.gstNumber.slice(0, 2);
                setGstType(stateCode === "24" ? "intra" : "inter");
            }

            toast.success(`Vendor "${newVendor.companyName}" created and selected automatically!`);
        } else {
            // Form is not open, just show success
            toast.success(`Vendor "${newVendor.companyName}" created successfully!`);
        }
    };

    const initialValues = {
        ownerGST: "24AAAFF2996A1ZS",
        ownerPAN: "AAAFF2996A",
        companyName: "",
        vendorId: "",
        vendorName: "",
        vendorGST: "",
        vendorAddress: "",
        vendorContact: "",
        vendorEmail: "",
        shipName: "",
        shipCompany: "Ferro Tube And Forge Industries",
        shipPhone: "",
        consigneeAddress: CONSIGNEE_ADDRESS,
        deliveryAddress: DELIVERY_ADDRESS,
        extraNote: "",
        includeTerms: false,
        poNumber: "",
        date: new Date().toISOString().slice(0, 10),
        discount: 0,
        taxSlab: "",
        items: [{ name: "", description: "", hsn: "", qty: "", rate: "", unit: "", itemId: "" }],
    };

    const validationSchema = Yup.object({
        companyName: Yup.string().required("Company Name is required"),
        vendorName: Yup.string().required("Contact Person is required"),
        vendorGST: Yup.string().required("Vendor GST is required"),
        vendorAddress: Yup.string().required("Vendor Address is required"),
        vendorContact: Yup.string().required("Vendor Contact is required"),
        vendorEmail: Yup.string().email("Invalid email").required("Vendor Email is required"),
        taxSlab: Yup.number()
            .required("Tax slab is required")
            .oneOf(TAX_SLABS.map(slab => slab.value), "Please select a valid tax slab"),
        items: Yup.array().of(
            Yup.object({
                name: Yup.string().required("Item Name is required"),
                qty: Yup.number()
                    .required("Quantity is required")
                    .moreThan(0, "Quantity must be more than 0"),
                rate: Yup.number().required("Rate is required").moreThan(0, "Rate must be more than 0"),
            })
        ),
    });

    const filteredOrders = useMemo(() => {
        if (!debouncedSearch) return orders;
        return orders.filter(order => {
            if (order.poNumber?.toLowerCase().includes(debouncedSearch)) return true;
            if (order.date?.toLowerCase().includes(debouncedSearch)) return true;
            if (order.vendorName?.toLowerCase().includes(debouncedSearch)) return true;
            if (order.companyName?.toLowerCase().includes(debouncedSearch)) return true;
            if (order.vendorGST?.toLowerCase().includes(debouncedSearch)) return true;
            if (order.vendorAddress?.toLowerCase().includes(debouncedSearch)) return true;
            if (order.vendorContact?.toLowerCase().includes(debouncedSearch)) return true;
            if (order.vendorEmail?.toLowerCase().includes(debouncedSearch)) return true;
            if (order.shipName?.toLowerCase().includes(debouncedSearch)) return true;
            if (order.shipCompany?.toLowerCase().includes(debouncedSearch)) return true;
            if (order.shipPhone?.toLowerCase().includes(debouncedSearch)) return true;
            if (order.items?.some(item =>
                item.name?.toLowerCase().includes(debouncedSearch) ||
                item.description?.toLowerCase().includes(debouncedSearch) ||
                item.hsn?.toLowerCase().includes(debouncedSearch)
            )) return true;
            return false;
        });
    }, [debouncedSearch, orders]);

    const paginatedOrders = useMemo(() => {
        if (debouncedSearch) return filteredOrders;
        const startIndex = (currentPage - 1) * itemsPerPage;
        return filteredOrders.slice(0, startIndex + itemsPerPage);
    }, [filteredOrders, currentPage, itemsPerPage, debouncedSearch]);

    const hasMoreOrders = useMemo(() => {
        return debouncedSearch ? false : currentPage * itemsPerPage < filteredOrders.length;
    }, [currentPage, itemsPerPage, filteredOrders.length, debouncedSearch]);

    const loadMoreOrders = () => {
        setCurrentPage(prev => prev + 1);
    };

    const calculateTotals = (items, discount = 0, vendorGST = "", taxSlab = 18) => {
        const subtotal = items.reduce((sum, item) => sum + (item.qty || 0) * (item.rate || 0), 0);
        const discountAmount = +(subtotal * (discount / 100)).toFixed(2);
        const discountedSubtotal = +(subtotal - discountAmount).toFixed(2);

        const isIntraState = vendorGST && vendorGST.startsWith("24");
        let cgst = 0, sgst = 0, igst = 0;
        if (isIntraState) {
            cgst = +(discountedSubtotal * (taxSlab / 2 / 100)).toFixed(2);
            sgst = +(discountedSubtotal * (taxSlab / 2 / 100)).toFixed(2);
        } else {
            igst = +(discountedSubtotal * (taxSlab / 100)).toFixed(2);
        }
        const total = +(discountedSubtotal + cgst + sgst + igst).toFixed(2);
        return { subtotal, discountAmount, discountedSubtotal, cgst, sgst, igst, total, isIntraState, taxSlab };
    };

    const handleVendorSelect = (e, setFieldValue) => {
        const selectedCompanyName = e.target.value;
        const selectedVendor = vendors.find(v => v.companyName === selectedCompanyName);
        if (selectedVendor) {
            setFieldValue("companyName", selectedVendor.companyName);
            setFieldValue("vendorName", selectedVendor.vendorName);
            setFieldValue("vendorGST", selectedVendor.gstNumber);
            setFieldValue("vendorAddress", selectedVendor.address);
            setFieldValue("vendorContact", selectedVendor.contactNumber);
            setFieldValue("vendorEmail", selectedVendor.email);
            setFieldValue("vendorId", selectedVendor.vendorId);

            if (selectedVendor.gstNumber && selectedVendor.gstNumber.length >= 2) {
                const stateCode = selectedVendor.gstNumber.slice(0, 2);
                setGstType(stateCode === "24" ? "intra" : "inter");
            }
        }
    };

    const handleItemSelect = (e, index, setFieldValue) => {
        const selectedItemName = e.target.value;
        const selectedItem = items.find(i => i.itemName === selectedItemName);
        if (selectedItem) {
            setFieldValue(`items.${index}.name`, selectedItem.itemName);
            setFieldValue(`items.${index}.description`, selectedItem.description);
            setFieldValue(`items.${index}.hsn`, selectedItem.hsnCode);
            setFieldValue(`items.${index}.unit`, selectedItem.unit);
            setFieldValue(`items.${index}.itemId`, selectedItem.itemId);
            if (selectedItem.rate) {
                setFieldValue(`items.${index}.rate`, selectedItem.rate);
            }
        }
    };

    const handleSubmit = async (values, { resetForm, setSubmitting, validateForm }) => {
        if (isSubmitting) return;
        setIsSubmitting(true);

        const errors = await validateForm(values);
        if (Object.keys(errors).length > 0) {
            Object.entries(errors).forEach(([field, error]) => {
                if (typeof error === "string") {
                    toast.error(`${field}: ${error}`);
                }
                if (field === "items" && Array.isArray(error)) {
                    error.forEach((itemError, index) => {
                        if (itemError && typeof itemError === "object") {
                            Object.entries(itemError).forEach(([key, val]) => {
                                toast.error(`Item ${index + 1} - ${key}: ${val}`);
                            });
                        }
                    });
                }
            });
            setIsSubmitting(false);
            setSubmitting(false);
            return;
        }

        try {
            const totals = calculateTotals(values.items, values.discount, values.vendorGST, values.taxSlab);
            const newOrder = {
                ...values,
                ...totals,
                discount: values.discount || 0,
                gstType: totals.isIntraState ? "intra" : "inter",
                terms: values.includeTerms ? TERMS_CONDITIONS : ""
            };
            const res = await axios.post(`${import.meta.env.VITE_API_URL}/po/create-po`, newOrder);

            if (res.data.success) {
                toast.success("Purchase Order saved successfully!");
                setOrders((prev) => [res.data.data, ...prev]);
                setShowForm(false);
                // Clear the ref when form is closed/reset
                formikSetFieldValueRef.current = null;
                resetForm();
            } else {
                toast.error("Failed to save Purchase Order.");
            }
        } catch (error) {
            toast.error("Error while submitting PO");
        } finally {
            setIsSubmitting(false);
            setSubmitting(false);
        }
    };

    const handleExportPDF = async () => {
        if (!selectedPO) {
            toast.warn("Please select a PO first");
            return;
        }
        const element = document.getElementById("po-pdf");
        const images = element.getElementsByTagName("img");
        const imageLoadPromises = Array.from(images).map((img) => {
            return new Promise((resolve) => {
                if (img.complete) {
                    resolve();
                } else {
                    img.onload = resolve;
                    img.onerror = resolve;
                }
            });
        });
        await Promise.race([
            Promise.all(imageLoadPromises),
            new Promise((resolve) => setTimeout(resolve, 3000)),
        ]);
        await html2pdf()
            .from(element)
            .set({
                margin: [35, 10, 10, 10],
                filename: `${selectedPO.poNumber}.pdf`,
                image: { type: "jpeg", quality: 0.98 },
                html2canvas: { scale: 2, useCORS: true, logging: false },
                jsPDF: { unit: "mm", format: "a4", orientation: "portrait" },
            })
            .save();
    };

    const handleExportExcel = () => {
        const dataToExport = filteredOrders.length > 0 ? filteredOrders : orders;
        if (dataToExport.length === 0) {
            toast.warn("No purchase orders to export");
            return;
        }
        const data = dataToExport.map(order => {
            const itemsString = order.items?.map(item =>
                `${item.name || 'N/A'} (Qty: ${item.qty || 0} ${item.unit || ''}, Rate: ₹${item.rate || 0})`
            ).join('; ') || 'No items';
            const totals = calculateTotals(
                order.items || [],
                order.discount || 0,
                order.vendorGST,
                order.taxSlab || 18
            );
            return {
                'PO Number': order.poNumber || 'N/A',
                'Date': order.date || 'N/A',
                'Company Name': order.companyName || 'N/A',
                'Vendor Name': order.vendorName || 'N/A',
                'Vendor GST': order.vendorGST || 'N/A',
                'Vendor Address': order.vendorAddress || 'N/A',
                'Vendor Contact': order.vendorContact || 'N/A',
                'Vendor Email': order.vendorEmail || 'N/A',
                'Shipping Company': order.shipCompany || 'N/A',
                'Shipping Contact': order.shipName || 'N/A',
                'Shipping Phone': order.shipPhone || 'N/A',
                'Consignee Address': order.consigneeAddress || 'N/A',
                'Delivery Address': order.deliveryAddress || 'N/A',
                'Tax Slab': order.taxSlab ? `${order.taxSlab}%` : '18%',
                'Discount': `${order.discount || 0}%`,
                'Subtotal': `₹${totals.subtotal.toFixed(2)}`,
                'Discount Amount': `₹${totals.discountAmount.toFixed(2)}`,
                'CGST': order.vendorGST?.startsWith('24') ? `₹${totals.cgst.toFixed(2)}` : 'N/A',
                'SGST': order.vendorGST?.startsWith('24') ? `₹${totals.sgst.toFixed(2)}` : 'N/A',
                'IGST': !order.vendorGST?.startsWith('24') ? `₹${totals.igst.toFixed(2)}` : 'N/A',
                'Total': `₹${totals.total.toFixed(2)}`,
                'Items Count': order.items?.length || 0,
                'Items Details': itemsString,
                'Extra Notes': order.extraNote || 'None',
                'Terms Included': order.includeTerms ? 'Yes' : 'No',
                'GST Type': order.vendorGST?.startsWith('24') ? 'Intra-State' : 'Inter-State'
            };
        });
        const worksheet = XLSX.utils.json_to_sheet(data);
        const columnWidths = [
            { wch: 15 }, { wch: 12 }, { wch: 25 }, { wch: 20 }, { wch: 20 },
            { wch: 30 }, { wch: 15 }, { wch: 25 }, { wch: 25 }, { wch: 20 },
            { wch: 15 }, { wch: 30 }, { wch: 30 }, { wch: 10 }, { wch: 10 },
            { wch: 15 }, { wch: 15 }, { wch: 15 }, { wch: 15 }, { wch: 15 },
            { wch: 15 }, { wch: 10 }, { wch: 50 }, { wch: 30 }, { wch: 15 }, { wch: 15 }
        ];
        worksheet['!cols'] = columnWidths;
        const workbook = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(workbook, worksheet, "Purchase Orders");
        const fileName = debouncedSearch ? "filtered_purchase_orders.xlsx" : "all_purchase_orders.xlsx";
        XLSX.writeFile(workbook, fileName);
        toast.success(`Exported ${dataToExport.length} purchase orders with detailed information`);
    };

    const handleUpdatePO = async (updatedPO) => {
        try {
            const { _id, createdAt, updatedAt, ...cleanPO } = updatedPO;
            cleanPO.date = updatedPO.date;
            const totals = calculateTotals(
                cleanPO.items || [],
                cleanPO.discount || 0,
                cleanPO.vendorGST,
                cleanPO.taxSlab || 18
            );
            const updateData = {
                ...cleanPO,
                ...totals,
                gstType: totals.isIntraState ? "intra" : "inter"
            };
            const res = await axios.put(
                `${import.meta.env.VITE_API_URL}/po/update-po/${updatedPO.poNumber}`,
                updateData
            );
            if (res.data.success) {
                setOrders(prev => prev.map(po =>
                    po.poNumber === updatedPO.poNumber ? res.data.data : po
                ));
                setSelectedPO(res.data.data);
                toast.success("Purchase Order updated successfully!");
                return true;
            } else {
                toast.error("Failed to update Purchase Order.");
                return false;
            }
        } catch (error) {
            console.error("Error while updating PO:", error);
            if (error.response?.data?.message && error.response.data.items) {
                if (error.response.data.items.length === 1) {
                    const item = error.response.data.items[0];
                    toast.error(`Cannot reduce quantity for "${item.name}" below ${item.receivedQty} (already received). Requested: ${item.requestedQty}`);
                } else {
                    const errorDetails = error.response.data.items.map(item =>
                        `"${item.name}": Requested ${item.requestedQty}, Received ${item.receivedQty}`
                    ).join('; ');
                    toast.error(`Cannot reduce quantities below received amounts: ${errorDetails}`);
                }
            } else {
                toast.error(error.response?.data?.message || "Error while updating PO");
            }
            return false;
        }
    };

    const checkGRNForPO = async (poNumber) => {
        try {
            const res = await axios.get(`${import.meta.env.VITE_API_URL}/grn/check-grn-for-po/${poNumber}`);
            return res.data.hasGRN;
        } catch (error) {
            console.error("Error checking GRN for PO:", error);
            return false;
        }
    };

    const handleDeletePO = async (poNumber) => {
        try {
            const res = await axios.delete(
                `${import.meta.env.VITE_API_URL}/po/delete-po/${poNumber}`
            );
            if (res.data.success) {
                setOrders(prev => prev.filter(po => po.poNumber !== poNumber));
                setSelectedPO(null);
                toast.success("Purchase Order deleted successfully!");
                return true;
            } else {
                toast.error("Failed to delete Purchase Order.");
                return false;
            }
        } catch (error) {
            console.error("Error while deleting PO:", error);
            toast.error(error.response?.data?.message || "Error while deleting PO");
            return false;
        }
    };

    const POModal = ({ po, onClose, onExport, onUpdate, onDelete }) => {
        const [isEditing, setIsEditing] = useState(false);
        const [editedPO, setEditedPO] = useState({});
        const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
        const [errors, setErrors] = useState({});
        const [grnCheckLoading, setGrnCheckLoading] = useState(false);
        const [grnQuantities, setGrnQuantities] = useState({});

        const [isUpdating, setIsUpdating] = useState(false);


        useEffect(() => {
            document.body.style.overflow = 'hidden';
            return () => {
                document.body.style.overflow = 'auto';
            };
        }, []);

        useEffect(() => {
            if (po) {
                setEditedPO({ ...po });
                setErrors({});
                loadGRNQuantities(po.poNumber);
            }
        }, [po]);

        const loadGRNQuantities = async (poNumber) => {
            try {
                const res = await axios.get(`${import.meta.env.VITE_API_URL}/po/check-items-grn/${poNumber}`);
                setGrnQuantities(res.data.itemGRNQuantities || {});
            } catch (error) {
                console.error("Error loading GRN quantities:", error);
            }
        };

        const checkItemsForGRN = async (items) => {
            setGrnCheckLoading(true);
            try {
                const validItems = items.filter(item =>
                    item && item.name && item.name.trim() !== "" &&
                    item.itemId && item.itemId.trim() !== ""
                );
                if (validItems.length === 0) {
                    return { itemsWithGRN: [], quantities: {} };
                }
                const itemNames = validItems.map(item => item.name).filter(name => name);
                const res = await axios.get(`${import.meta.env.VITE_API_URL}/po/check-items-grn/${po.poNumber}`, {
                    params: { itemNames: itemNames.join(',') }
                });
                return {
                    itemsWithGRN: res.data.itemsWithGRN || [],
                    quantities: res.data.itemGRNQuantities || {}
                };
            } catch (error) {
                console.error("Error checking GRN for items:", error);
                return { itemsWithGRN: [], quantities: {} };
            } finally {
                setGrnCheckLoading(false);
            }
        };

        const handleDeleteClick = async () => {
            setGrnCheckLoading(true);
            try {
                const hasGRN = await checkGRNForPO(po.poNumber);
                if (hasGRN) {
                    toast.error("Cannot delete PO because GRN(s) have been created for it");
                    return;
                }
                setShowDeleteConfirm(true);
            } catch (error) {
                console.error("Error checking GRN:", error);
                toast.error("Error checking GRN status");
            } finally {
                setGrnCheckLoading(false);
            }
        };

        const handleAddItem = () => {
            setEditedPO(prev => ({
                ...prev,
                items: [...(prev.items || []), {
                    name: "",
                    description: "",
                    hsn: "",
                    qty: "",
                    rate: "",
                    unit: "",
                    itemId: "new"
                }]
            }));
        };

        const handleRemoveItem = async (index) => {
            if (editedPO.items.length <= 1) {
                toast.warn("At least one item is required");
                return;
            }
            const itemToRemove = editedPO.items[index];
            const isNewItem = !itemToRemove.itemId || itemToRemove.itemId === "" ||
                itemToRemove.itemId === "new" || !itemToRemove.name;
            if (isNewItem) {
                setEditedPO(prev => ({
                    ...prev,
                    items: prev.items.filter((_, i) => i !== index)
                }));
                return;
            }
            if (itemToRemove && itemToRemove.name) {
                setGrnCheckLoading(true);
                try {
                    const { itemsWithGRN } = await checkItemsForGRN([itemToRemove]);
                    const hasGRN = itemsWithGRN.includes(itemToRemove.name);
                    if (hasGRN) {
                        toast.error(`Cannot remove "${itemToRemove.name}" because GRN has been created for this item`);
                        return;
                    }
                    setEditedPO(prev => ({
                        ...prev,
                        items: prev.items.filter((_, i) => i !== index)
                    }));
                    setErrors(prev => {
                        const newErrors = { ...prev };
                        Object.keys(newErrors).forEach(key => {
                            if (key.startsWith(`items.${index}`)) {
                                delete newErrors[key];
                            }
                        });
                        return newErrors;
                    });
                } catch (error) {
                    console.error("Error checking GRN:", error);
                    setEditedPO(prev => ({
                        ...prev,
                        items: prev.items.filter((_, i) => i !== index)
                    }));
                } finally {
                    setGrnCheckLoading(false);
                }
            } else {
                setEditedPO(prev => ({
                    ...prev,
                    items: prev.items.filter((_, i) => i !== index)
                }));
            }
        };

        const validateForm = (values) => {
            const newErrors = {};
            if (values.shipName && /^[0-9]+$/.test(values.shipName)) {
                newErrors.shipName = "Contact person should not contain only numbers";
            }
            if (values.shipPhone) {
                if (!/^[0-9]+$/.test(values.shipPhone)) {
                    newErrors.shipPhone = "Phone must contain only digits";
                } else if (values.shipPhone.length < 10) {
                    newErrors.shipPhone = "Phone must be at least 10 digits";
                }
            }
            if (values.discount < 0 || values.discount > 100) {
                newErrors.discount = "Discount must be between 0 and 100%";
            }
            if (!values.taxSlab || values.taxSlab <= 0) {
                newErrors.taxSlab = "Please select a valid tax slab";
            }
            if (values.items && values.items.length > 0) {
                values.items.forEach((item, index) => {
                    if (!item.name) {
                        newErrors[`items.${index}.name`] = "Item name is required";
                    }
                    if (!item.qty || item.qty <= 0) {
                        newErrors[`items.${index}.qty`] = "Quantity must be greater than 0";
                    }
                    if (!item.rate || item.rate <= 0) {
                        newErrors[`items.${index}.rate`] = "Rate must be greater than 0";
                    }
                });
            }
            return newErrors;
        };

        const handleInputChange = (e) => {
            const { name, value } = e.target;
            if (name === "shipName" && /^[0-9]+$/.test(value)) {
                setErrors(prev => ({ ...prev, [name]: "Contact person should not contain only numbers" }));
                return;
            }
            let processedValue = value;
            if (name === "discount" || name === "taxSlab") {
                processedValue = value === "" ? "" : Number(value);
            }
            setEditedPO(prev => ({ ...prev, [name]: processedValue }));
            const fieldErrors = validateForm({ ...editedPO, [name]: processedValue });
            setErrors(prev => ({ ...prev, [name]: fieldErrors[name] }));
        };

        const handleItemChange = (index, field, value) => {
            const updatedItems = [...editedPO.items];
            if (field === 'qty' || field === 'rate') {
                updatedItems[index] = { ...updatedItems[index], [field]: parseFloat(value) || 0 };
            } else {
                updatedItems[index] = { ...updatedItems[index], [field]: value };
            }
            setEditedPO(prev => ({
                ...prev,
                items: updatedItems
            }));
            const fieldErrors = validateForm({ ...editedPO, items: updatedItems });
            setErrors(prev => ({
                ...prev,
                [`items.${index}.${field}`]: fieldErrors[`items.${index}.${field}`]
            }));
        };

        const handleVendorSelect = (selectedOption) => {
            if (selectedOption) {
                const selectedVendor = selectedOption.vendorData;
                setEditedPO(prev => ({
                    ...prev,
                    companyName: selectedVendor.companyName,
                    vendorName: selectedVendor.vendorName,
                    vendorGST: selectedVendor.gstNumber,
                    vendorAddress: selectedVendor.address,
                    vendorContact: selectedVendor.contactNumber,
                    vendorEmail: selectedVendor.email,
                    vendorId: selectedVendor.vendorId
                }));
            }
        };

        const handleItemSelect = (selectedOption, index) => {
            if (selectedOption) {
                const selectedItem = selectedOption.itemData;
                const updatedItems = [...editedPO.items];
                updatedItems[index] = {
                    ...updatedItems[index],
                    name: selectedItem.itemName,
                    description: selectedItem.description,
                    hsn: selectedItem.hsnCode,
                    unit: selectedItem.unit,
                    itemId: selectedItem.itemId,
                    rate: selectedItem.rate || updatedItems[index].rate
                };
                setEditedPO(prev => ({
                    ...prev,
                    items: updatedItems
                }));
                setErrors(prev => {
                    const newErrors = { ...prev };
                    delete newErrors[`items.${index}.name`];
                    return newErrors;
                });
            }
        };

        const handleSave = async () => {
            // 👇 ADD THIS - Prevent multiple clicks
            if (isUpdating) return;

            const originalItems = po.items || [];
            const updatedItems = editedPO.items || [];
            const removedItems = originalItems.filter(originalItem =>
                !updatedItems.some(updatedItem => updatedItem.name === originalItem.name)
            );
            if (removedItems.length > 0) {
                const { itemsWithGRN } = await checkItemsForGRN(removedItems);
                if (itemsWithGRN.length > 0) {
                    toast.error(`Cannot remove items with GRNs: ${itemsWithGRN.join(', ')}`);
                    return;
                }
            }
            const itemsWithInsufficientQty = [];
            editedPO.items.forEach(item => {
                const receivedQty = grnQuantities[item.name] || 0;
                if (item.qty < receivedQty) {
                    itemsWithInsufficientQty.push({
                        name: item.name,
                        requested: item.qty,
                        received: receivedQty
                    });
                }
            });
            if (itemsWithInsufficientQty.length > 0) {
                if (itemsWithInsufficientQty.length === 1) {
                    const item = itemsWithInsufficientQty[0];
                    toast.error(`Cannot reduce quantity for "${item.name}" below ${item.received} (already received). Requested: ${item.requested}`);
                } else {
                    const errorMessage = itemsWithInsufficientQty.map(item =>
                        `"${item.name}": Requested ${item.requested}, Received ${item.received}`
                    ).join('; ');
                    toast.error(`Cannot reduce quantities below received amounts: ${errorMessage}`);
                }
                return;
            }
            const formErrors = validateForm(editedPO);
            if (Object.keys(formErrors).length > 0) {
                setErrors(formErrors);
                toast.error("Please fix the errors before saving");
                return;
            }

            // 👇 ADD THIS - Start loading
            setIsUpdating(true);

            try {
                const success = await onUpdate(editedPO);
                if (success) {
                    setIsEditing(false);
                    setErrors({});
                }
            } catch (error) {
                console.error("Error updating PO:", error);
                if (error.response?.data?.message && error.response.data.items) {
                    if (error.response.data.items.length === 1) {
                        const item = error.response.data.items[0];
                        toast.error(`Cannot reduce quantity for "${item.name}" below ${item.receivedQty} (already received). Requested: ${item.requestedQty}`);
                    } else {
                        const errorDetails = error.response.data.items.map(item =>
                            `"${item.name}": Requested ${item.requestedQty}, Received ${item.receivedQty}`
                        ).join('; ');
                        toast.error(`Cannot reduce quantities below received amounts: ${errorDetails}`);
                    }
                } else {
                    toast.error(error.response?.data?.message || "Error while updating PO");
                }
            } finally {
                // 👇 ADD THIS - Stop loading
                setIsUpdating(false);
            }
        };

        const calculateTotals = (items, discount = 0, vendorGST = "", taxSlab = 18) => {
            const validItems = (items || []).filter(item => item.qty && item.rate);
            const subtotal = validItems.reduce((sum, item) => sum + (item.qty || 0) * (item.rate || 0), 0);
            const discountAmount = +(subtotal * (discount / 100)).toFixed(2);
            const discountedSubtotal = +(subtotal - discountAmount).toFixed(2);
            const isIntraState = vendorGST && vendorGST.startsWith("24");
            let cgst = 0, sgst = 0, igst = 0;
            if (isIntraState) {
                cgst = +(discountedSubtotal * (taxSlab / 2 / 100)).toFixed(2);
                sgst = +(discountedSubtotal * (taxSlab / 2 / 100)).toFixed(2);
            } else {
                igst = +(discountedSubtotal * (taxSlab / 100)).toFixed(2);
            }
            const total = +(discountedSubtotal + cgst + sgst + igst).toFixed(2);
            return { subtotal, discountAmount, discountedSubtotal, cgst, sgst, igst, total, isIntraState };
        };

        if (!po) return null;

        const totals = calculateTotals(
            editedPO.items || [],
            editedPO.discount || 0,
            editedPO.vendorGST,
            editedPO.taxSlab || 18
        );

        return (
            <div className="modal-overlay" onClick={onClose}>
                <div className="modal-content" onClick={e => e.stopPropagation()}>
                    <div className="modal-header">
                        <div className="modal-title">
                            {isEditing ? "Edit Purchase Order" : `PO: ${po.poNumber}`}
                        </div>
                        <button className="modal-close" onClick={onClose}>
                            &times;
                        </button>
                    </div>

                    <div className="modal-body">
                        <div className="po-details-grid">
                            <div className="detail-row">
                                <span className="detail-label">PO Number:</span>
                                <span className="detail-value">{po.poNumber}</span>
                            </div>
                            <div className="detail-row">
                                <span className="detail-label">Date:</span>
                                {isEditing ? (
                                    <div className="edit-field-container">
                                        <input
                                            type="date"
                                            name="date"
                                            value={editedPO.date || ''}
                                            onChange={handleInputChange}
                                            className="edit-input"
                                        />
                                    </div>
                                ) : (
                                    <span className="detail-value">{po.date}</span>
                                )}
                            </div>

                            <div className="section-header">Vendor Details</div>
                            <div className="detail-row">
                                <span className="detail-label">Company Name:</span>
                                {isEditing ? (
                                    <div className="edit-field-container">
                                        <Select
                                            className="react-select-container"
                                            classNamePrefix="react-select"
                                            options={vendors.map(vendor => ({
                                                value: vendor.companyName,
                                                label: vendor.companyName,
                                                vendorData: vendor
                                            }))}
                                            onChange={handleVendorSelect}
                                            value={{
                                                value: editedPO.companyName,
                                                label: editedPO.companyName
                                            }}
                                            placeholder="Select Company"
                                            isSearchable={true}
                                            noOptionsMessage={() => "No companies found"}
                                        />
                                    </div>
                                ) : (
                                    <span className="detail-value">{po.companyName || 'N/A'}</span>
                                )}
                            </div>
                            <div className="detail-row">
                                <span className="detail-label">GSTIN:</span>
                                <span className="detail-value">{isEditing ? editedPO.vendorGST : po.vendorGST}</span>
                            </div>
                            <div className="detail-row">
                                <span className="detail-label">Address:</span>
                                <span className="detail-value">{isEditing ? editedPO.vendorAddress : po.vendorAddress}</span>
                            </div>
                            <div className="detail-row">
                                <span className="detail-label">Contact Person:</span>
                                <span className="detail-value">{isEditing ? editedPO.vendorName : po.vendorName}</span>
                            </div>
                            <div className="detail-row">
                                <span className="detail-label">Contact:</span>
                                <span className="detail-value">{isEditing ? editedPO.vendorContact : po.vendorContact}</span>
                            </div>
                            <div className="detail-row">
                                <span className="detail-label">Email:</span>
                                <span className="detail-value">{isEditing ? editedPO.vendorEmail : po.vendorEmail}</span>
                            </div>

                            <div className="section-header">Shipping Details</div>
                            <div className="detail-row">
                                <span className="detail-label">Company Name:</span>
                                <span className="detail-value">{po.shipCompany}</span>
                            </div>
                            <div className="detail-row">
                                <span className="detail-label">Contact Person</span>
                                {isEditing ? (
                                    <div className="edit-field-container">
                                        <input
                                            type="text"
                                            name="shipName"
                                            value={editedPO.shipName || ''}
                                            onChange={handleInputChange}
                                            className={`edit-input ${errors.shipName ? 'error' : ''}`}
                                            placeholder="Optional"
                                        />
                                        {errors.shipName && <div className="error-message">{errors.shipName}</div>}
                                    </div>
                                ) : (
                                    <span className="detail-value">{po.shipName || 'Not provided'}</span>
                                )}
                            </div>
                            <div className="detail-row">
                                <span className="detail-label">Phone</span>
                                {isEditing ? (
                                    <div className="edit-field-container">
                                        <input
                                            type="text"
                                            name="shipPhone"
                                            value={editedPO.shipPhone || ''}
                                            onChange={handleInputChange}
                                            className={`edit-input ${errors.shipPhone ? 'error' : ''}`}
                                            placeholder="Optional"
                                        />
                                        {errors.shipPhone && <div className="error-message">{errors.shipPhone}</div>}
                                    </div>
                                ) : (
                                    <span className="detail-value">{po.shipPhone || 'Not provided'}</span>
                                )}
                            </div>

                            <div className="section-header">Address Details</div>
                            <div className="detail-row">
                                <span className="detail-label">Consignee Address:</span>
                                <span className="detail-value">{po.consigneeAddress}</span>
                            </div>
                            <div className="detail-row">
                                <span className="detail-label">Delivery Address:</span>
                                <span className="detail-value">{po.deliveryAddress}</span>
                            </div>

                            <div className="section-header">Tax & Discount</div>
                            <div className="detail-row">
                                <span className="detail-label">Tax Slab</span>
                                {isEditing ? (
                                    <div className="edit-field-container">
                                        <select
                                            name="taxSlab"
                                            value={editedPO.taxSlab || ''}
                                            onChange={handleInputChange}
                                            className={`edit-input ${errors.taxSlab ? 'error' : ''}`}
                                        >
                                            <option value="">Select Tax Slab</option>
                                            {TAX_SLABS.map(slab => (
                                                <option key={slab.value} value={slab.value}>
                                                    {slab.label}
                                                </option>
                                            ))}
                                        </select>
                                        {errors.taxSlab && <div className="error-message">{errors.taxSlab}</div>}
                                    </div>
                                ) : (
                                    <span className="detail-value">{po.taxSlab ? `${po.taxSlab}%` : '18%'}</span>
                                )}
                            </div>
                            <div className="detail-row">
                                <span className="detail-label">Discount</span>
                                {isEditing ? (
                                    <div className="edit-field-container">
                                        <input
                                            type="number"
                                            name="discount"
                                            value={editedPO.discount || ''}
                                            onChange={handleInputChange}
                                            min="0"
                                            max="100"
                                            step="0.01"
                                            className={`edit-input ${errors.discount ? 'error' : ''}`}
                                        />
                                        <span>%</span>
                                        {errors.discount && <div className="error-message">{errors.discount}</div>}
                                    </div>
                                ) : (
                                    <span className="detail-value">{po.discount || 0}%</span>
                                )}
                            </div>

                            <div className="section-header">
                                Items Ordered
                                {isEditing && (
                                    <button
                                        className="new-add-item-btn"
                                        onClick={handleAddItem}
                                        type="button"
                                    >
                                        <FaPlus /> Add Item
                                    </button>
                                )}
                            </div>

                            {(editedPO.items || []).map((item, index) => {
                                const receivedQty = grnQuantities[item.name] || 0;
                                return (
                                    <div key={index} className="item-card">
                                        <div className="item-header">
                                            {isEditing ? (
                                                <div className="edit-field-container" style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                                    <Select
                                                        className="react-select-container"
                                                        classNamePrefix="react-select"
                                                        options={items
                                                            .filter(availableItem =>
                                                                !editedPO.items.some((selectedItem, selectedIndex) =>
                                                                    selectedIndex !== index &&
                                                                    selectedItem.name === availableItem.itemName
                                                                )
                                                            )
                                                            .map(item => ({
                                                                value: item.itemName,
                                                                label: item.itemName,
                                                                itemData: item
                                                            }))
                                                        }
                                                        onChange={(selectedOption) => handleItemSelect(selectedOption, index)}
                                                        value={item.name ? {
                                                            value: item.name,
                                                            label: item.name
                                                        } : null}
                                                        placeholder="Select Item"
                                                        isSearchable={true}
                                                        noOptionsMessage={() => "No items available"}
                                                    />
                                                    {editedPO.items.length > 1 && (
                                                        <button
                                                            type="button"
                                                            className="remove-item-btn"
                                                            onClick={() => handleRemoveItem(index)}
                                                            title="Remove item"
                                                            disabled={grnCheckLoading}
                                                        >
                                                            {grnCheckLoading ? "..." : <FaTrash />}
                                                        </button>
                                                    )}
                                                </div>
                                            ) : (
                                                <span className="item-name">{item.name}</span>
                                            )}
                                            <span className="item-hsn">HSN: {item.hsn || 'N/A'}</span>
                                        </div>

                                        <div className="item-description">
                                            {item.description || 'No description'}
                                        </div>

                                        <div className="item-details">
                                            <div>
                                                <span>Qty: </span>
                                                {isEditing ? (
                                                    <div className="edit-field-container">
                                                        <input
                                                            type="number"
                                                            min={receivedQty}
                                                            step="0.01"
                                                            value={item.qty || ''}
                                                            onChange={(e) => handleItemChange(index, 'qty', e.target.value)}
                                                            className={`edit-input ${errors[`items.${index}.qty`] ? 'error' : ''}`}
                                                        />
                                                        <span>{item.unit}</span>
                                                        {errors[`items.${index}.qty`] && (
                                                            <div className="error-message">{errors[`items.${index}.qty`]}</div>
                                                        )}
                                                        {receivedQty > 0 && (
                                                            <div className="quantity-warning">
                                                                Minimum: {receivedQty} (already received)
                                                            </div>
                                                        )}
                                                    </div>
                                                ) : (
                                                    <span>{item.qty} {item.unit}</span>
                                                )}
                                            </div>

                                            <div>
                                                <span>Rate: </span>
                                                {isEditing ? (
                                                    <div className="edit-field-container">
                                                        <input
                                                            type="number"
                                                            min="0"
                                                            step="0.01"
                                                            value={item.rate || ''}
                                                            onChange={(e) => handleItemChange(index, 'rate', e.target.value)}
                                                            className={`edit-input ${errors[`items.${index}.rate`] ? 'error' : ''}`}
                                                        />
                                                        {errors[`items.${index}.rate`] && (
                                                            <div className="error-message">{errors[`items.${index}.rate`]}</div>
                                                        )}
                                                    </div>
                                                ) : (
                                                    <span>₹{item.rate?.toFixed(2)}</span>
                                                )}
                                            </div>

                                            <span>Total: ₹{((item.qty || 0) * (item.rate || 0)).toFixed(2)}</span>
                                        </div>

                                        {errors[`items.${index}.name`] && (
                                            <div className="error-message">{errors[`items.${index}.name`]}</div>
                                        )}
                                    </div>
                                );
                            })}

                            <div className="section-header">Additional Notes</div>
                            <div className="detail-row">
                                {isEditing ? (
                                    <div className="edit-field-container">
                                        <textarea
                                            name="extraNote"
                                            value={editedPO.extraNote || ''}
                                            onChange={handleInputChange}
                                            className="edit-textarea"
                                            rows="3"
                                            placeholder="Add any additional notes here..."
                                        />
                                    </div>
                                ) : (
                                    <span className="detail-value">{po.extraNote || 'No additional notes'}</span>
                                )}
                            </div>

                            <div className="section-header">Order Summary</div>
                            <div className="totals-section">
                                <div className="total-row">
                                    <span>Subtotal:</span>
                                    <span>₹{totals.subtotal.toFixed(2)}</span>
                                </div>
                                {(editedPO.discount || 0) > 0 && (
                                    <>
                                        <div className="total-row">
                                            <span>Discount ({editedPO.discount}%):</span>
                                            <span>-₹{totals.discountAmount.toFixed(2)}</span>
                                        </div>
                                        <div className="total-row">
                                            <span>Discounted Subtotal:</span>
                                            <span>₹{totals.discountedSubtotal.toFixed(2)}</span>
                                        </div>
                                    </>
                                )}
                                {totals.isIntraState ? (
                                    <>
                                        <div className="total-row">
                                            <span>CGST ({(editedPO.taxSlab || 18) / 2}%):</span>
                                            <span>₹{totals.cgst.toFixed(2)}</span>
                                        </div>
                                        <div className="total-row">
                                            <span>SGST ({(editedPO.taxSlab || 18) / 2}%):</span>
                                            <span>₹{totals.sgst.toFixed(2)}</span>
                                        </div>
                                    </>
                                ) : (
                                    <div className="total-row">
                                        <span>IGST ({editedPO.taxSlab || 18}%):</span>
                                        <span>₹{totals.igst.toFixed(2)}</span>
                                    </div>
                                )}
                                <div className="total-row grand-total">
                                    <span>Total:</span>
                                    <span>₹{totals.total.toFixed(2)}</span>
                                </div>
                            </div>
                        </div>
                    </div>

                    <div className="modal-footer">
                        <button className="export-btn" onClick={onExport}>
                            <FaFileExport /> Export as PDF
                        </button>
                        <button
                            className={`update-btn ${isEditing ? 'save-btn' : ''}`}
                            onClick={isEditing ? handleSave : () => setIsEditing(true)}
                            disabled={isUpdating}  // 👈 ADD THIS
                        >
                            {isEditing ? <FaSave /> : <FaEdit />}
                            {isEditing ? (isUpdating ? "Saving..." : "Save Changes") : "Update"}
                        </button>
                        <button
                            className="delete-btn"
                            onClick={handleDeleteClick}
                            disabled={grnCheckLoading}
                        >
                            {grnCheckLoading ? "Checking..." : <><FaTrash /> Delete</>}
                        </button>
                    </div>
                </div>

                {showDeleteConfirm && (
                    <div className="confirm-dialog-overlay">
                        <div className="confirm-dialog">
                            <h3>Confirm Deletion</h3>
                            <p>Are you sure you want to delete PO {po.poNumber}? This action cannot be undone.</p>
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
                                        onDelete(po.poNumber);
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
        );
    };

    return (
        <Navbar>
            <ToastContainer position="top-center" autoClose={3000} />
            <div className="main">
                <div className="page-header">
                    <h2>Purchase Orders</h2>
                    <div className="right-section">
                        <div className="search-container">
                            <FaSearch className="search-icon" />
                            <input
                                type="text"
                                placeholder="Search POs..."
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                            />
                        </div>
                        <div className="action-buttons-group">
                            <button className="export-all-btn" onClick={handleExportExcel}>
                                <FaFileExcel /> Export All
                            </button>
                            <button className="add-btn" onClick={() => setShowForm(!showForm)}>
                                <FaPlus /> {showForm ? "Close PO" : "Create PO"}
                            </button>
                        </div>
                    </div>
                </div>

                {isLoading && <div className="loading">Loading data...</div>}

                {showForm && (
                    <div className="form-container premium">
                        <Formik
                            initialValues={getInitialValues()}
                            validationSchema={validationSchema}
                            validateOnBlur={false}
                            validateOnChange={false}
                            onSubmit={handleSubmit}
                        >
                            {({ errors, values, setFieldValue, validateForm, submitCount }) => {

                                // Capture setFieldValue into the ref every render so it's always fresh
                                formikSetFieldValueRef.current = setFieldValue;

                                useEffect(() => {
                                    if (submitCount > 0 && Object.keys(errors).length > 0) {
                                        Object.entries(errors).forEach(([field, error]) => {
                                            if (typeof error === "string") {
                                                toast.error(`${field}: ${error}`);
                                            } else if (field === "items" && Array.isArray(error)) {
                                                error.forEach((itemError, index) => {
                                                    if (itemError) {
                                                        Object.entries(itemError).forEach(([key, val]) => {
                                                            toast.error(`Item ${index + 1} - ${key}: ${val}`);
                                                        });
                                                    }
                                                });
                                            }
                                        });
                                    }
                                }, [submitCount, errors]);

                                return (
                                    <>
                                        <div className="po-form-header">
                                            <h2>Create Purchase Order</h2>
                                            <div className="date-container">
                                                <span className="date-label">Date:</span>
                                                <Field
                                                    name="date"
                                                    type="date"
                                                    className="po-date-editable"
                                                    onChange={(e) => {
                                                        setFieldValue("date", e.target.value);
                                                    }}
                                                />
                                                <ErrorMessage name="date" component="div" className="error-message" />
                                            </div>
                                        </div>
                                        <Form>
                                            <div className="form-group-row">
                                            </div>

                                            <div className="section-header-with-button">
                                                <h3>Vendor Details</h3>
                                                <button
                                                    type="button"
                                                    className="add-vendor-btn"
                                                    onClick={() => setShowAddVendorModal(true)}
                                                >
                                                    <FaUserPlus /> Add Vendor
                                                </button>
                                            </div>
                                            <div className="form-group-row">
                                                <div className="field-wrapper">
                                                    <label>Company Name</label>
                                                    {/* ✅ FIX: Added key prop to force re-render when company name changes */}
                                                    <Select
                                                        key={values.companyName || "no-company"}
                                                        className="react-select-container"
                                                        classNamePrefix="react-select"
                                                        options={vendors.map(vendor => ({
                                                            value: vendor.companyName,
                                                            label: vendor.companyName,
                                                            vendorData: vendor
                                                        }))}
                                                        onChange={(selectedOption) => {
                                                            if (selectedOption) {
                                                                handleVendorSelect(
                                                                    { target: { value: selectedOption.value } },
                                                                    setFieldValue
                                                                );
                                                            }
                                                        }}
                                                        value={values.companyName ? {
                                                            value: values.companyName,
                                                            label: values.companyName
                                                        } : null}
                                                        placeholder="Select Company"
                                                        isSearchable={true}
                                                        noOptionsMessage={() => "No companies found"}
                                                    />
                                                </div>
                                                <div className="field-wrapper">
                                                    <label>GSTIN</label>
                                                    <Field name="vendorGST" readOnly />
                                                </div>
                                                <div className="field-wrapper">
                                                    <label>Address</label>
                                                    <Field name="vendorAddress" readOnly />
                                                </div>
                                                <div className="field-wrapper">
                                                    <label>Contact Person</label>
                                                    <Field name="vendorName" readOnly />
                                                </div>
                                                <div className="field-wrapper">
                                                    <label>Contact</label>
                                                    <Field name="vendorContact" readOnly />
                                                </div>
                                                <div className="field-wrapper">
                                                    <label>Email</label>
                                                    <Field name="vendorEmail" readOnly />
                                                </div>
                                            </div>

                                            <h3>Shipping Details</h3>
                                            <div className="form-group-row">
                                                <div className="field-wrapper">
                                                    <label>Company Name</label>
                                                    <Field name="shipCompany" readOnly value="MANUFACTURING" />
                                                </div>
                                                <div className="field-wrapper">
                                                    <label>Contact Person</label>
                                                    <Field name="shipName" placeholder="Enter Contact Person" />
                                                </div>
                                                <div className="field-wrapper">
                                                    <label>Phone</label>
                                                    <Field name="shipPhone" placeholder="Enter Phone Number" />
                                                </div>
                                            </div>

                                            <h3>Address Details</h3>
                                            <div className="form-group-row">
                                                <div className="field-wrapper">
                                                    <label>Consignee Address</label>
                                                    <Field name="consigneeAddress" as="textarea" rows="3" value={CONSIGNEE_ADDRESS} readOnly />
                                                </div>
                                                <div className="field-wrapper">
                                                    <label>Delivery Address</label>
                                                    <Field name="deliveryAddress" as="textarea" rows="3" value={DELIVERY_ADDRESS} readOnly />
                                                </div>
                                            </div>

                                            <h3>Item Details</h3>
                                            <FieldArray name="items">
                                                {({ remove, push }) => (
                                                    <div className="form-items">
                                                        {values.items.map((item, index) => (
                                                            <div className="item-row" key={index}>
                                                                <Select
                                                                    className="react-select-container"
                                                                    classNamePrefix="react-select"
                                                                    options={items
                                                                        .filter(availableItem =>
                                                                            !values.items.some((selectedItem, selectedIndex) =>
                                                                                selectedIndex !== index &&
                                                                                selectedItem.name === availableItem.itemName
                                                                            )
                                                                        )
                                                                        .map(item => ({
                                                                            value: item.itemName,
                                                                            label: item.itemName,
                                                                            itemData: item
                                                                        }))
                                                                    }
                                                                    onChange={(selectedOption) => {
                                                                        if (selectedOption) {
                                                                            handleItemSelect(
                                                                                { target: { value: selectedOption.value } },
                                                                                index,
                                                                                setFieldValue
                                                                            );
                                                                        }
                                                                    }}
                                                                    value={item.name ? {
                                                                        value: item.name,
                                                                        label: item.name
                                                                    } : null}
                                                                    placeholder="Item"
                                                                    isSearchable={true}
                                                                    noOptionsMessage={() => "No items available"}
                                                                />
                                                                <Field name={`items.${index}.description`} readOnly placeholder="Description" />
                                                                <Field name={`items.${index}.hsn`} readOnly placeholder="HSN" />
                                                                <Field
                                                                    name={`items.${index}.qty`}
                                                                    type="number"
                                                                    placeholder="Qty"
                                                                    min="0.01"
                                                                    step="0.01"
                                                                />
                                                                <Field name={`items.${index}.rate`} type="number" placeholder="Rate (₹)" min="0" step="0.01" />
                                                                <Field name={`items.${index}.unit`} readOnly placeholder="Unit" />
                                                                {values.items.length > 1 && (
                                                                    <button
                                                                        type="button"
                                                                        className="remove-btn"
                                                                        onClick={() => remove(index)}
                                                                    >
                                                                        <FaTrash />
                                                                    </button>
                                                                )}
                                                            </div>
                                                        ))}
                                                        <button
                                                            type="button"
                                                            className="add-btn"
                                                            onClick={() => push({ name: "", description: "", hsn: "", qty: 1, rate: 0, unit: "" })}
                                                        >
                                                            + Add Item
                                                        </button>
                                                    </div>
                                                )}
                                            </FieldArray>

                                            <h3>Tax Information</h3>
                                            <div className="form-group-row">
                                                <div className="field-wrapper">
                                                    <label>Tax Slab <span className="required">*</span></label>
                                                    <Field
                                                        as="select"
                                                        name="taxSlab"
                                                        onChange={(e) => setFieldValue("taxSlab", Number(e.target.value))}
                                                    >
                                                        <option value="">Select Tax Slab</option>
                                                        {TAX_SLABS.map((slab) => (
                                                            <option key={slab.value} value={slab.value}>
                                                                {slab.label}
                                                            </option>
                                                        ))}
                                                    </Field>
                                                    <ErrorMessage name="taxSlab" component="div" className="error-message" />
                                                </div>
                                            </div>

                                            <div className="field-wrapper">
                                                <label>Discount (%)</label>
                                                <Field
                                                    name="discount"
                                                    type="number"
                                                    min="0"
                                                    max="100"
                                                    step="0.01"
                                                    placeholder="0-100%"
                                                    onInput={(e) => {
                                                        if (e.target.value > 100) e.target.value = 100;
                                                        if (e.target.value < 0) e.target.value = 0;
                                                    }}
                                                />
                                            </div>

                                            <div className="field-wrapper">
                                                <label>Extra Note (Optional)</label>
                                                <Field name="extraNote" as="textarea" rows="3" />
                                            </div>

                                            <div className="terms-checkbox">
                                                <label>
                                                    <Field type="checkbox" name="includeTerms" />
                                                    Terms and Conditions Apply
                                                </label>
                                            </div>

                                            <div className="totals">
                                                {(() => {
                                                    const totals = calculateTotals(values.items, values.discount, values.vendorGST, values.taxSlab);
                                                    return (
                                                        <>
                                                            <p>Subtotal: ₹{totals.subtotal.toFixed(2)}</p>
                                                            {values.discount > 0 && (
                                                                <>
                                                                    <p>Discount ({values.discount}%): -₹{totals.discountAmount.toFixed(2)}</p>
                                                                    <p>Discounted Subtotal: ₹{totals.discountedSubtotal.toFixed(2)}</p>
                                                                </>
                                                            )}
                                                            {totals.isIntraState ? (
                                                                <>
                                                                    <p>CGST ({values.taxSlab / 2}%): ₹{totals.cgst.toFixed(2)}</p>
                                                                    <p>SGST ({values.taxSlab / 2}%): ₹{totals.sgst.toFixed(2)}</p>
                                                                </>
                                                            ) : (
                                                                <p>IGST ({values.taxSlab}%): ₹{totals.igst.toFixed(2)}</p>
                                                            )}
                                                            <p>Total: ₹{totals.total.toFixed(2)}</p>
                                                        </>
                                                    );
                                                })()}
                                            </div>

                                            <button
                                                type="submit"
                                                disabled={isSubmitting}
                                                className={isSubmitting ? "submitting" : ""}
                                            >
                                                {isSubmitting ? "Submitting..." : "Submit PO"}
                                            </button>
                                        </Form>
                                    </>
                                );
                            }}
                        </Formik>
                    </div>
                )}

                <div className="data-table">
                    <table>
                        <thead>
                            <tr>
                                <th>PO No</th>
                                <th>Date</th>
                                <th>Company</th>
                                <th>Vendor</th>
                                <th>Total</th>
                            </tr>
                        </thead>
                        <tbody>
                            {paginatedOrders.map((po) => (
                                <tr
                                    key={po.poNumber}
                                    onClick={() => setSelectedPO(po)}
                                    className={selectedPO?.poNumber === po.poNumber ? "selected" : ""}
                                >
                                    <td>{po.poNumber}</td>
                                    <td>{po.date}</td>
                                    <td>{po.companyName}</td>
                                    <td>{po.vendorName}</td>
                                    <td>₹{(po.total || 0).toFixed(2)}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                    {hasMoreOrders && (
                        <div className="load-more-container">
                            <button className="load-more-btn" onClick={loadMoreOrders}>
                                Load More
                            </button>
                        </div>
                    )}
                </div>

                <div style={{ display: "none" }}>
                    {selectedPO && <PurchaseOrderPrint po={selectedPO} />}
                </div>

                {selectedPO && (
                    <POModal
                        po={selectedPO}
                        onClose={() => setSelectedPO(null)}
                        onExport={handleExportPDF}
                        onUpdate={handleUpdatePO}
                        onDelete={handleDeletePO}
                    />
                )}

                <AddVendorModal
                    isOpen={showAddVendorModal}
                    onClose={() => setShowAddVendorModal(false)}
                    onVendorCreated={handleVendorCreated}
                    vendors={vendors}
                />
            </div>
        </Navbar>
    );
};

export default PurchaseOrder;