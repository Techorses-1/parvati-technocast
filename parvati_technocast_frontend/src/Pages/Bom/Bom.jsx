import React, { useState, useEffect, useRef, useMemo } from "react";
import { Formik, Form, Field, FieldArray } from "formik";
import * as Yup from "yup";
import { toast, ToastContainer } from "react-toastify";
import { FaPlus, FaFileExport, FaFileExcel, FaSearch, FaTrash, FaEdit, FaSave, FaCopy, FaBox, FaList } from "react-icons/fa";
import Navbar from "../../Components/Sidebar/Navbar";
import html2pdf from "html2pdf.js";
import BOMPrint from "./BOMPrint";
import "react-toastify/dist/ReactToastify.css";
import "./Bom.scss";
import axios from "axios";
import * as XLSX from "xlsx";
import Select from 'react-select';

// Helper function to capitalize first letter
const capitalizeFirstLetter = (str) => {
    if (!str) return "";
    return str.charAt(0).toUpperCase() + str.slice(1).toLowerCase();
};

const Bom = () => {
    const [boms, setBoms] = useState([]);
    const [showForm, setShowForm] = useState(false);
    const [selectedBOM, setSelectedBOM] = useState(null);
    const [isEditingBOM, setIsEditingBOM] = useState(false);
    const [editedBOM, setEditedBOM] = useState({});
    const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
    const [items, setItems] = useState([]);
    const [units, setUnits] = useState([]);
    const [isLoading, setIsLoading] = useState(false);
    const [searchTerm, setSearchTerm] = useState("");
    const [debouncedSearch, setDebouncedSearch] = useState("");
    const [showLoader, setShowLoader] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const loaderTimeoutRef = useRef(null);

    // ✅ NEW: Tab state
    const [activeTab, setActiveTab] = useState("products"); // "products" or "created"
    const [producedProducts, setProducedProducts] = useState([]);
    const [producedProductsSummary, setProducedProductsSummary] = useState(null);
    const [loadingProduced, setLoadingProduced] = useState(false);
    const [selectedProducedProduct, setSelectedProducedProduct] = useState(null);

    const [currentPage, setCurrentPage] = useState(1);
    const [itemsPerPage, setItemsPerPage] = useState(9);

    useEffect(() => {
        window.scrollTo(0, 0);
    }, []);

    useEffect(() => {
        if (loaderTimeoutRef.current) clearTimeout(loaderTimeoutRef.current);

        if (searchTerm.trim()) {
            loaderTimeoutRef.current = setTimeout(() => {
                setShowLoader(true);
            }, 300);

            const searchTimeout = setTimeout(() => {
                if (loaderTimeoutRef.current) clearTimeout(loaderTimeoutRef.current);
                setDebouncedSearch(searchTerm.trim().toLowerCase());
                setCurrentPage(1);
                setShowLoader(false);
            }, 300);

            return () => {
                clearTimeout(searchTimeout);
                if (loaderTimeoutRef.current) clearTimeout(loaderTimeoutRef.current);
                setShowLoader(false);
            };
        } else {
            setDebouncedSearch("");
            setCurrentPage(1);
            setShowLoader(false);
        }
    }, [searchTerm]);

    // Fetch Items
    useEffect(() => {
        const fetchItems = async () => {
            setIsLoading(true);
            try {
                const response = await axios.get(`${import.meta.env.VITE_API_URL}/items/get-items`);
                const sortedItems = response.data.sort(
                    (a, b) =>
                        new Date(b.createdAt || b.date || Date.now()) -
                        new Date(a.createdAt || a.date || Date.now())
                );
                setItems(sortedItems);
            } catch (error) {
                toast.error("Failed to fetch items");
                console.error("Error fetching items:", error);
            } finally {
                setIsLoading(false);
            }
        };
        fetchItems();
    }, []);

    // Fetch Units from backend
    useEffect(() => {
        const fetchUnits = async () => {
            try {
                const response = await axios.get(`${import.meta.env.VITE_API_URL}/units/get-units`);
                setUnits(response.data);
            } catch (error) {
                console.error("Error fetching units:", error);
                toast.error("Failed to load units");
            }
        };
        fetchUnits();
    }, []);

    // Fetch BOMs
    useEffect(() => {
        const fetchBOMs = async () => {
            try {
                const response = await axios.get(`${import.meta.env.VITE_API_URL}/bom/get-boms`);
                const sortedBOMs = response.data.data.sort((a, b) =>
                    new Date(b.createdAt) - new Date(a.createdAt)
                );
                setBoms(sortedBOMs);
            } catch (error) {
                toast.error("Failed to fetch BOMs");
                console.error("Error fetching BOMs:", error);
            }
        };
        fetchBOMs();
    }, []);

    // ✅ NEW: Fetch Produced Products when tab changes to "created"
    useEffect(() => {
        if (activeTab === "created") {
            fetchProducedProducts();
        }
    }, [activeTab]);

    const fetchProducedProducts = async () => {
        setLoadingProduced(true);
        try {
            const response = await axios.get(`${import.meta.env.VITE_API_URL}/workorder/get-produced-products-summary`);
            if (response.data.success) {
                setProducedProducts(response.data.data.products || []);
                setProducedProductsSummary({
                    totalProducts: response.data.data.totalProducts,
                    totalQuantity: response.data.data.totalQuantity,
                    availableQuantity: response.data.data.availableQuantity,
                    inStockProducts: response.data.data.inStockProducts,
                    lowStockProducts: response.data.data.lowStockProducts,
                    outOfStockProducts: response.data.data.outOfStockProducts
                });
            }
        } catch (error) {
            console.error("Error fetching produced products:", error);
            toast.error("Failed to fetch produced products");
        } finally {
            setLoadingProduced(false);
        }
    };

    // Convert units to select options format
    const unitOptions = useMemo(() => {
        return units.map(unit => ({
            value: unit.unitName,
            label: capitalizeFirstLetter(unit.unitName)
        }));
    }, [units]);

    // Initial values
    const initialValues = {
        productName: "",
        description: "",
        hsnCode: "",
        unit: "",
        items: [
            {
                itemId: "",
                itemName: "",
                itemDescription: "",
                requiredQty: 0,
                unit: ""
            },
        ],
    };

    // Validation schema
    const validationSchema = Yup.object({
        productName: Yup.string()
            .required("Product Name is required"),
        description: Yup.string().required("Description is required"),
        hsnCode: Yup.string()
            .required("HSN Code is required")
            .matches(/^\d+$/, "HSN Code must contain only numbers"),
        unit: Yup.string().required("Unit is required"),
        items: Yup.array()
            .of(
                Yup.object({
                    itemId: Yup.string().required("Item selection is required"),
                    itemName: Yup.string().required("Item name is required"),
                    requiredQty: Yup.number()
                        .required("Required quantity is required")
                        .moreThan(0, "Required quantity must be more than 0")
                        .typeError("Required quantity must be a number")
                        .test(
                            'is-decimal',
                            'Required quantity can have up to 2 decimal places',
                            value => value === undefined || /^\d+(\.\d{1,2})?$/.test(value)
                        ),
                })
            )
            .min(1, "At least one item is required"),
    });

    // Filter BOMs
    const filteredBOMs = useMemo(() => {
        if (!debouncedSearch) return boms;

        return boms.filter(bom => {
            if (bom.productName?.toLowerCase().includes(debouncedSearch)) return true;
            if (bom.description?.toLowerCase().includes(debouncedSearch)) return true;
            if (bom.hsnCode?.toLowerCase().includes(debouncedSearch)) return true;
            if (bom.unit?.toLowerCase().includes(debouncedSearch)) return true;
            if (bom.items?.some(item =>
                item.itemName?.toLowerCase().includes(debouncedSearch) ||
                item.itemDescription?.toLowerCase().includes(debouncedSearch)
            )) return true;
            return false;
        });
    }, [debouncedSearch, boms]);

    // ✅ NEW: Filter Produced Products
    const filteredProducedProducts = useMemo(() => {
        if (!debouncedSearch) return producedProducts;

        return producedProducts.filter(product => {
            if (product.productName?.toLowerCase().includes(debouncedSearch)) return true;
            if (product.bomId?.toLowerCase().includes(debouncedSearch)) return true;
            if (product.producedProductId?.toLowerCase().includes(debouncedSearch)) return true;
            return false;
        });
    }, [debouncedSearch, producedProducts]);

    // Paginated BOMs
    const paginatedBOMs = useMemo(() => {
        if (debouncedSearch) return filteredBOMs;
        const startIndex = (currentPage - 1) * itemsPerPage;
        return filteredBOMs.slice(0, startIndex + itemsPerPage);
    }, [filteredBOMs, currentPage, itemsPerPage, debouncedSearch]);

    // ✅ NEW: Paginated Produced Products
    const paginatedProducedProducts = useMemo(() => {
        if (debouncedSearch) return filteredProducedProducts;
        const startIndex = (currentPage - 1) * itemsPerPage;
        return filteredProducedProducts.slice(0, startIndex + itemsPerPage);
    }, [filteredProducedProducts, currentPage, itemsPerPage, debouncedSearch]);

    const hasMoreBOMs = useMemo(() => {
        return debouncedSearch ? false : currentPage * itemsPerPage < filteredBOMs.length;
    }, [currentPage, itemsPerPage, filteredBOMs.length, debouncedSearch]);

    const hasMoreProducedProducts = useMemo(() => {
        return debouncedSearch ? false : currentPage * itemsPerPage < filteredProducedProducts.length;
    }, [currentPage, itemsPerPage, filteredProducedProducts.length, debouncedSearch]);

    const loadMoreBOMs = () => {
        setCurrentPage(prev => prev + 1);
    };

    const loadMoreProducedProducts = () => {
        setCurrentPage(prev => prev + 1);
    };

    // Get available items for selection (excluding already selected items)
    const getAvailableItems = (currentItems, currentIndex) => {
        return items
            .filter(item => {
                return !currentItems.some((selectedItem, idx) =>
                    idx !== currentIndex && selectedItem.itemId === item.itemId
                );
            })
            .map(item => ({
                value: item.itemId,
                label: item.itemName,
                itemData: item
            }));
    };

    // Item select handler - auto-fills unit from selected item
    const handleItemSelect = (selectedOption, index, setFieldValue) => {
        if (selectedOption) {
            setFieldValue(`items.${index}.itemId`, selectedOption.value);
            setFieldValue(`items.${index}.itemName`, selectedOption.label);
            setFieldValue(`items.${index}.itemDescription`, selectedOption.itemData.description);
            setFieldValue(`items.${index}.unit`, selectedOption.itemData.unit || "");
        } else {
            setFieldValue(`items.${index}.itemId`, "");
            setFieldValue(`items.${index}.itemName`, "");
            setFieldValue(`items.${index}.itemDescription`, "");
            setFieldValue(`items.${index}.unit`, "");
        }
    };

    // Regular submit handler
    const handleSubmit = async (values, { resetForm, setSubmitting, setErrors: setFormErrors }) => {
        if (isSubmitting) return;
        setIsSubmitting(true);

        try {
            const response = await axios.post(
                `${import.meta.env.VITE_API_URL}/bom/create-bom`,
                values
            );
            toast.success("BOM created successfully!");
            setBoms((prev) => [...prev, response.data.data]);
            setShowForm(false);
            resetForm();
            setFormErrors({});
        } catch (error) {
            console.error("Error saving BOM:", error);
            toast.error(error.response?.data?.message || "Failed to save BOM");
        } finally {
            setIsSubmitting(false);
            setSubmitting(false);
        }
    };

    // Submit & Add Another handler
    const handleSubmitAndAddAnother = async (values, { resetForm, setSubmitting, setErrors: setFormErrors }) => {
        if (isSubmitting) return;
        setIsSubmitting(true);

        try {
            const response = await axios.post(
                `${import.meta.env.VITE_API_URL}/bom/create-bom`,
                values
            );
            toast.success("BOM created successfully! You can add another.");
            setBoms((prev) => [...prev, response.data.data]);

            // Reset form but keep it open
            resetForm();
            setFormErrors({});

            // Keep the form open
            setShowForm(true);
        } catch (error) {
            console.error("Error saving BOM:", error);
            toast.error(error.response?.data?.message || "Failed to save BOM");
        } finally {
            setIsSubmitting(false);
            setSubmitting(false);
        }
    };

    // Export PDF
    const handleExportPDF = () => {
        if (!selectedBOM) return toast.warn("Select a BOM to export");
        const element = document.getElementById("bom-pdf");
        html2pdf().from(element).set({ filename: `${selectedBOM.productName}.pdf` }).save();
    };

    // Export Excel
    const handleExportExcel = () => {
        const dataToExport = filteredBOMs.length > 0 ? filteredBOMs : boms;

        if (dataToExport.length === 0) {
            toast.warn("No BOMs to export");
            return;
        }

        const data = dataToExport.map((bom) => {
            const itemsString = bom.items?.map(item =>
                `${item.itemName || 'N/A'} (Qty: ${item.requiredQty || 0} ${item.unit ? capitalizeFirstLetter(item.unit) : ''})`
            ).join('; ') || 'No items';

            return {
                'BOM ID': bom.bomId || 'N/A',
                'Product Name': bom.productName || 'N/A',
                'Description': bom.description || 'N/A',
                'HSN Code': bom.hsnCode || 'N/A',
                'Unit': bom.unit ? capitalizeFirstLetter(bom.unit) : 'N/A',
                'Total Items': bom.items?.length || 0,
                'Items Details': itemsString,
                'Created Date': new Date(bom.createdAt).toLocaleDateString(),
                'Status': 'Active'
            };
        });

        const worksheet = XLSX.utils.json_to_sheet(data);
        const columnWidths = [
            { wch: 15 }, { wch: 25 }, { wch: 30 }, { wch: 15 }, { wch: 10 },
            { wch: 12 }, { wch: 50 }, { wch: 15 }, { wch: 10 }
        ];
        worksheet['!cols'] = columnWidths;
        const workbook = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(workbook, worksheet, "BOMs");
        const fileName = debouncedSearch ? "filtered_boms.xlsx" : "all_boms.xlsx";
        XLSX.writeFile(workbook, fileName);
        toast.success(`Exported ${dataToExport.length} BOMs with detailed information`);
    };

    // ✅ NEW: Export Produced Products Excel
    const handleExportProducedExcel = () => {
        const dataToExport = filteredProducedProducts.length > 0 ? filteredProducedProducts : producedProducts;

        if (dataToExport.length === 0) {
            toast.warn("No produced products to export");
            return;
        }

        const data = dataToExport.map((product) => {
            return {
                'Product ID': product.producedProductId || 'N/A',
                'BOM ID': product.bomId || 'N/A',
                'Product Name': product.productName || 'N/A',
                'Total Quantity': product.totalQuantity || 0,
                'Available Quantity': product.availableQuantity || 0,
                'Unit': product.unit ? capitalizeFirstLetter(product.unit) : 'N/A',
                'Status': product.status || 'N/A',
                'Source Count': product.sourceCount || 0
            };
        });

        const worksheet = XLSX.utils.json_to_sheet(data);
        const workbook = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(workbook, worksheet, "Produced Products");
        const fileName = debouncedSearch ? "filtered_produced_products.xlsx" : "all_produced_products.xlsx";
        XLSX.writeFile(workbook, fileName);
        toast.success(`Exported ${dataToExport.length} produced products`);
    };

    // Update BOM
    const handleUpdateBOM = async (updatedBOM) => {
        try {
            const response = await axios.put(
                `${import.meta.env.VITE_API_URL}/bom/update-bom/${updatedBOM.bomId}`,
                updatedBOM
            );
            setBoms(prev =>
                prev.map(bom =>
                    bom.bomId === updatedBOM.bomId ? response.data.data : bom
                )
            );
            setSelectedBOM(response.data.data);
            toast.success("BOM updated successfully!");
            return response.data.data;
        } catch (error) {
            console.error("Error updating BOM:", error);
            toast.error(error.response?.data?.message || "Error updating BOM");
            throw error;
        }
    };

    // Delete BOM
    const handleDeleteBOM = async (bomId) => {
        try {
            await axios.delete(
                `${import.meta.env.VITE_API_URL}/bom/delete-bom/${bomId}`
            );
            setBoms(prev => prev.filter(bom => bom.bomId !== bomId));
            setSelectedBOM(null);
            toast.success("BOM deleted successfully!");
        } catch (error) {
            console.error("Error deleting BOM:", error);
            toast.error(error.response?.data?.message || "Error deleting BOM");
        }
    };

    // ✅ NEW: ProducedProductModal Component
    const ProducedProductModal = ({ product, onClose }) => {
        const [history, setHistory] = useState([]);
        const [loadingHistory, setLoadingHistory] = useState(false);

        useEffect(() => {
            document.body.style.overflow = 'hidden';
            return () => {
                document.body.style.overflow = 'auto';
            };
        }, []);

        useEffect(() => {
            if (product) {
                fetchProductHistory();
            }
        }, [product]);

        const fetchProductHistory = async () => {
            setLoadingHistory(true);
            try {
                const response = await axios.get(
                    `${import.meta.env.VITE_API_URL}/workorder/get-produced-product-history/${product.bomId}`
                );
                if (response.data.success) {
                    setHistory(response.data.data.history || []);
                }
            } catch (error) {
                console.error("Error fetching product history:", error);
                toast.error("Failed to fetch product history");
            } finally {
                setLoadingHistory(false);
            }
        };

        if (!product) return null;

        return (
            <div className="modal-overlay" onClick={onClose}>
                <div className="modal-content produced-product-modal" onClick={e => e.stopPropagation()}>
                    <div className="modal-header">
                        <div className="modal-title">Produced Product: {product.productName}</div>
                        <button className="modal-close" onClick={onClose}>&times;</button>
                    </div>

                    <div className="modal-body">
                        <div className="product-summary-cards">
                            <div className="summary-card">
                                <span className="card-label">Product ID</span>
                                <span className="card-value">{product.producedProductId}</span>
                            </div>
                            <div className="summary-card">
                                <span className="card-label">BOM ID</span>
                                <span className="card-value">{product.bomId}</span>
                            </div>
                            <div className="summary-card">
                                <span className="card-label">Total Produced</span>
                                <span className="card-value">{product.totalQuantity} {product.unit ? capitalizeFirstLetter(product.unit) : ''}</span>
                            </div>
                            <div className="summary-card">
                                <span className="card-label">Available Stock</span>
                                <span className="card-value">{product.availableQuantity} {product.unit ? capitalizeFirstLetter(product.unit) : ''}</span>
                            </div>
                            <div className="summary-card">
                                <span className="card-label">Status</span>
                                <span className={`card-value status-${product.status?.toLowerCase().replace(/\s+/g, '-')}`}>
                                    {product.status}
                                </span>
                            </div>
                        </div>

                        <div className="section-header">
                            <span>Work Order History</span>
                            <span className="history-count">{history.length} entries</span>
                        </div>

                        {loadingHistory ? (
                            <div className="loading-history">
                                <div className="spinner"></div>
                                <p>Loading history...</p>
                            </div>
                        ) : (
                            <div className="history-table-container">
                                <table className="history-table">
                                    <thead>
                                        <tr>
                                            <th>Work Order</th>
                                            <th>Quantity</th>
                                            <th>Source</th>
                                            <th>Date</th>
                                            <th>Cancellation ID</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {history.length > 0 ? (
                                            history.map((entry, index) => (
                                                <tr key={index}>
                                                    <td>{entry.workOrderNumber}</td>
                                                    <td>{entry.quantity} {product.unit ? capitalizeFirstLetter(product.unit) : ''}</td>
                                                    <td>
                                                        <span className={`source-badge ${entry.source?.toLowerCase().replace(/\s+/g, '-')}`}>
                                                            {entry.source}
                                                        </span>
                                                    </td>
                                                    <td>{new Date(entry.producedDate).toLocaleDateString()}</td>
                                                    <td>{entry.cancellationId}</td>
                                                </tr>
                                            ))
                                        ) : (
                                            <tr>
                                                <td colSpan="5" className="no-data">No history available</td>
                                            </tr>
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </div>

                    <div className="modal-footer">
                        <button className="cancel-btn" onClick={onClose}>Close</button>
                    </div>
                </div>
            </div>
        );
    };

    // BOMModal component
    const BOMModal = ({ bom, onClose, onExport, onUpdate, onDelete }) => {
        const [isEditing, setIsEditing] = useState(false);
        const [editedBOM, setEditedBOM] = useState({});
        const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
        const [errors, setErrors] = useState({});
        const [unitsList, setUnitsList] = useState([]);
        const [isUpdating, setIsUpdating] = useState(false);


        useEffect(() => {
            document.body.style.overflow = 'hidden';
            return () => {
                document.body.style.overflow = 'auto';
            };
        }, []);

        useEffect(() => {
            if (bom) {
                setEditedBOM({ ...bom });
                setErrors({});
            }
            // Fetch units for dropdown
            axios.get(`${import.meta.env.VITE_API_URL}/units/get-units`)
                .then(res => setUnitsList(res.data))
                .catch(err => console.error("Error fetching units:", err));
        }, [bom]);

        const unitOptionsModal = useMemo(() => {
            return unitsList.map(unit => ({
                value: unit.unitName,
                label: capitalizeFirstLetter(unit.unitName)
            }));
        }, [unitsList]);

        const validateField = (name, value) => {
            let error = "";

            if (name === "productName") {
                if (!value) {
                    error = "Product Name is required";
                } else if (!/^(?=.*[a-zA-Z])[a-zA-Z0-9\s]+$/.test(value)) {
                    error = "Product Name must contain at least one letter and can include numbers";
                }
            } else if (name === "description" && !value) {
                error = "Description is required";
            } else if (name === "hsnCode") {
                if (!value) {
                    error = "HSN Code is required";
                } else if (!/^\d+$/.test(value)) {
                    error = "HSN Code must contain only numbers";
                }
            } else if (name === "unit" && !value) {
                error = "Unit is required";
            } else if (name.startsWith("items.") && name.endsWith(".requiredQty")) {
                const index = parseInt(name.split(".")[1]);
                if (!value || isNaN(value) || value <= 0) {
                    error = "Required quantity must be more than 0";
                }
            }
            return error;
        };

        const handleInputChange = (e) => {
            const { name, value } = e.target;
            const error = validateField(name, value);

            setEditedBOM(prev => ({ ...prev, [name]: value }));
            setErrors(prev => ({ ...prev, [name]: error }));
        };

        const handleItemQtyChange = (index, value) => {
            const name = `items.${index}.requiredQty`;
            const error = validateField(name, value);

            setEditedBOM(prev => {
                const newItems = [...prev.items];
                newItems[index] = { ...newItems[index], requiredQty: Number(value) };
                return { ...prev, items: newItems };
            });
            setErrors(prev => ({ ...prev, [name]: error }));
        };

        const validateForm = () => {
            const newErrors = {};

            if (!editedBOM.productName) {
                newErrors.productName = "Product Name is required";
            } else if (!/^(?=.*[a-zA-Z])[a-zA-Z0-9\s]+$/.test(editedBOM.productName)) {
                newErrors.productName = "Product Name must contain at least one letter and can include numbers";
            }

            if (!editedBOM.description) {
                newErrors.description = "Description is required";
            }
            if (!editedBOM.hsnCode) {
                newErrors.hsnCode = "HSN Code is required";
            } else if (!/^\d+$/.test(editedBOM.hsnCode)) {
                newErrors.hsnCode = "HSN Code must contain only numbers";
            }
            if (!editedBOM.unit) {
                newErrors.unit = "Unit is required";
            }

            if (!editedBOM.items || editedBOM.items.length === 0) {
                newErrors.items = "At least one item is required";
            } else {
                editedBOM.items.forEach((item, index) => {
                    if (!item.requiredQty || item.requiredQty <= 0) {
                        newErrors[`items.${index}.requiredQty`] = "Required quantity must be more than 0";
                    }
                });
            }

            setErrors(newErrors);
            return Object.keys(newErrors).length === 0;
        };

        const handleSave = async () => {
            // 👇 ADD THIS - Prevent multiple clicks
            if (isUpdating) return;

            if (!validateForm()) {
                toast.error("Please fix the validation errors before saving");
                return;
            }

            // 👇 ADD THIS - Start loading
            setIsUpdating(true);

            try {
                const updatedBOM = await onUpdate(editedBOM);
                setEditedBOM(updatedBOM);
                setIsEditing(false);
                setErrors({});
            } catch (error) {
                console.error("Error updating BOM:", error);
            } finally {
                // 👇 ADD THIS - Stop loading
                setIsUpdating(false);
            }
        };

        if (!bom) return null;

        return (
            <div className="modal-overlay" onClick={onClose}>
                <div className="modal-content" onClick={e => e.stopPropagation()}>
                    <div className="modal-header">
                        <div className="modal-title">
                            {isEditing ? "Edit BOM" : `BOM: ${bom.productName}`}
                        </div>
                        <button className="modal-close" onClick={onClose}>
                            &times;
                        </button>
                    </div>

                    <div className="modal-body">
                        <div className="wo-details-grid">
                            <div className="detail-row">
                                <span className="detail-label">Product Name:</span>
                                {isEditing ? (
                                    <div className="field-wrapper">
                                        <input
                                            type="text"
                                            name="productName"
                                            value={editedBOM.productName || ''}
                                            onChange={handleInputChange}
                                            className={`edit-input ${errors.productName ? 'error' : ''}`}
                                        />
                                        {errors.productName && <div className="error-message">{errors.productName}</div>}
                                    </div>
                                ) : (
                                    <span className="detail-value">{bom.productName}</span>
                                )}
                            </div>

                            <div className="detail-row">
                                <span className="detail-label">Description:</span>
                                {isEditing ? (
                                    <div className="field-wrapper">
                                        <input
                                            type="text"
                                            name="description"
                                            value={editedBOM.description || ''}
                                            onChange={handleInputChange}
                                            className={`edit-input ${errors.description ? 'error' : ''}`}
                                        />
                                        {errors.description && <div className="error-message">{errors.description}</div>}
                                    </div>
                                ) : (
                                    <span className="detail-value">{bom.description || 'N/A'}</span>
                                )}
                            </div>

                            <div className="detail-row">
                                <span className="detail-label">HSN Code:</span>
                                {isEditing ? (
                                    <div className="field-wrapper">
                                        <input
                                            type="text"
                                            name="hsnCode"
                                            value={editedBOM.hsnCode || ''}
                                            onChange={handleInputChange}
                                            className={`edit-input ${errors.hsnCode ? 'error' : ''}`}
                                        />
                                        {errors.hsnCode && <div className="error-message">{errors.hsnCode}</div>}
                                    </div>
                                ) : (
                                    <span className="detail-value">{bom.hsnCode || 'N/A'}</span>
                                )}
                            </div>

                            <div className="detail-row">
                                <span className="detail-label">Unit:</span>
                                {isEditing ? (
                                    <div className="field-wrapper">
                                        <select
                                            name="unit"
                                            value={editedBOM.unit || ''}
                                            onChange={handleInputChange}
                                            className={`edit-input ${errors.unit ? 'error' : ''}`}
                                        >
                                            <option value="">Select Unit</option>
                                            {unitOptionsModal.map(option => (
                                                <option key={option.value} value={option.value}>
                                                    {option.label}
                                                </option>
                                            ))}
                                        </select>
                                        {errors.unit && <div className="error-message">{errors.unit}</div>}
                                    </div>
                                ) : (
                                    <span className="detail-value">{bom.unit ? capitalizeFirstLetter(bom.unit) : 'N/A'}</span>
                                )}
                            </div>

                            <div className="detail-row">
                                <span className="detail-label">BOM ID:</span>
                                <span className="detail-value">{bom.bomId}</span>
                            </div>

                            <div className="detail-row">
                                <span className="detail-label">Created At:</span>
                                <span className="detail-value">
                                    {new Date(bom.createdAt).toLocaleDateString()}
                                </span>
                            </div>

                            <div className="section-header">Components</div>
                            <div className="items-grid">
                                {(editedBOM.items || bom.items)?.map((item, index) => (
                                    <div key={index} className="item-card">
                                        <div className="item-header">
                                            <span className="item-name">{item.itemName}</span>
                                        </div>
                                        <div className="item-details">
                                            <span>Description: {item.itemDescription || 'N/A'}</span>
                                            <span>Unit: {item.unit ? capitalizeFirstLetter(item.unit) : 'N/A'}</span>
                                            <div className="quantity-control">
                                                <span>Required Qty: </span>
                                                {isEditing ? (
                                                    <div className="field-wrapper">
                                                        <input
                                                            type="number"
                                                            min="0"
                                                            step="0.01"
                                                            value={editedBOM.items?.[index]?.requiredQty || item.requiredQty}
                                                            onChange={(e) => handleItemQtyChange(index, e.target.value)}
                                                            className={`qty-input ${errors[`items.${index}.requiredQty`] ? 'error' : ''}`}
                                                        />
                                                        {errors[`items.${index}.requiredQty`] && (
                                                            <div className="error-message">{errors[`items.${index}.requiredQty`]}</div>
                                                        )}
                                                    </div>
                                                ) : (
                                                    <span>{item.requiredQty}</span>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                ))}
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
                            <p>Are you sure you want to delete BOM {bom.productName}? This action cannot be undone.</p>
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
                                        onDelete(bom.bomId);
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
                {/* ✅ NEW: Tab Navigation */}
                <div className="tab-navigation">
                    <button
                        className={`tab-btn ${activeTab === "products" ? "active" : ""}`}
                        onClick={() => {
                            setActiveTab("products");
                            setCurrentPage(1);
                            setSearchTerm("");
                        }}
                    >
                        <FaList /> Products (BOM)
                    </button>
                    <button
                        className={`tab-btn ${activeTab === "created" ? "active" : ""}`}
                        onClick={() => {
                            setActiveTab("created");
                            setCurrentPage(1);
                            setSearchTerm("");
                        }}
                    >
                        <FaBox /> Created Products
                    </button>
                </div>

                {/* ✅ NEW: Summary Cards for Created Products Tab */}
                {activeTab === "created" && producedProductsSummary && (
                    <div className="produced-summary-cards">
                        <div className="summary-card">
                            <span className="card-label">Total Products</span>
                            <span className="card-value">{producedProductsSummary.totalProducts}</span>
                        </div>
                        <div className="summary-card">
                            <span className="card-label">Total Quantity</span>
                            <span className="card-value">{producedProductsSummary.totalQuantity}</span>
                        </div>
                        <div className="summary-card">
                            <span className="card-label">Available Stock</span>
                            <span className="card-value">{producedProductsSummary.availableQuantity}</span>
                        </div>
                        <div className="summary-card in-stock">
                            <span className="card-label">In Stock</span>
                            <span className="card-value">{producedProductsSummary.inStockProducts}</span>
                        </div>
                        <div className="summary-card low-stock">
                            <span className="card-label">Low Stock</span>
                            <span className="card-value">{producedProductsSummary.lowStockProducts}</span>
                        </div>
                        <div className="summary-card out-of-stock">
                            <span className="card-label">Out of Stock</span>
                            <span className="card-value">{producedProductsSummary.outOfStockProducts}</span>
                        </div>
                    </div>
                )}

                <div className="page-header">
                    <h2>{activeTab === "products" ? "Products (BOM)" : "Created Products"}</h2>
                    <div className="right-section">
                        <div className="search-container">
                            <FaSearch className="search-icon" />
                            <input
                                type="text"
                                placeholder={activeTab === "products" ? "Search BOMs..." : "Search Created Products..."}
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                            />
                        </div>
                        <div className="action-buttons-group">
                            <button
                                className="export-all-btn"
                                onClick={activeTab === "products" ? handleExportExcel : handleExportProducedExcel}
                            >
                                <FaFileExcel /> Export All
                            </button>
                            {activeTab === "products" && (
                                <button className="add-btn" onClick={() => setShowForm(!showForm)}>
                                    <FaPlus /> {showForm ? "Close" : "Create"}
                                </button>
                            )}
                            {activeTab === "created" && (
                                <button className="refresh-btn" onClick={fetchProducedProducts}>
                                    <FaSearch /> Refresh
                                </button>
                            )}
                        </div>
                    </div>
                </div>

                {isLoading && activeTab === "products" && <div className="loading">Loading items...</div>}
                {loadingProduced && activeTab === "created" && <div className="loading">Loading produced products...</div>}

                {/* Products Tab Content */}
                {activeTab === "products" && (
                    <>
                        {showForm && (
                            <div className="form-container premium">
                                <h2>Create Product</h2>
                                <Formik
                                    initialValues={initialValues}
                                    validationSchema={validationSchema}
                                    validateOnBlur={false}
                                    validateOnChange={false}
                                    onSubmit={handleSubmit}
                                >
                                    {({ values, setFieldValue, errors, touched, submitCount, resetForm, setErrors: setFormErrors }) => {
                                        const hasShownErrorsRef = useRef(false);

                                        useEffect(() => {
                                            if (submitCount > 0 && Object.keys(errors).length > 0 && !hasShownErrorsRef.current) {
                                                hasShownErrorsRef.current = true;

                                                if (errors.productName) toast.error(errors.productName);
                                                if (errors.description) toast.error(errors.description);
                                                if (errors.hsnCode) toast.error(errors.hsnCode);
                                                if (errors.unit) toast.error(errors.unit);

                                                if (typeof errors.items === 'string') {
                                                    toast.error(errors.items);
                                                }

                                                if (Array.isArray(errors.items)) {
                                                    errors.items.forEach((itemError, index) => {
                                                        if (itemError?.itemId)
                                                            toast.error(`Item ${index + 1}: ${itemError.itemId}`);
                                                        if (itemError?.requiredQty)
                                                            toast.error(`Item ${index + 1}: ${itemError.requiredQty}`);
                                                    });
                                                }
                                            }

                                            if (Object.keys(errors).length === 0 && submitCount > 0) {
                                                hasShownErrorsRef.current = false;
                                            }
                                        }, [submitCount, errors]);

                                        return (
                                            <Form>
                                                <div className="form-group-row-4cols">
                                                    <div className="grn-field-wrapper">
                                                        <label>Product Name *</label>
                                                        <Field
                                                            name="productName"
                                                            className={errors.productName && touched.productName ? 'error' : ''}
                                                        />
                                                        {errors.productName && touched.productName && (
                                                            <div className="error-message">{errors.productName}</div>
                                                        )}
                                                    </div>
                                                    <div className="grn-field-wrapper">
                                                        <label>Description *</label>
                                                        <Field name="description"
                                                            className={errors.description && touched.description ? 'error' : ''}
                                                        />
                                                        {errors.description && touched.description && (
                                                            <div className="error-message">{errors.description}</div>
                                                        )}
                                                    </div>
                                                    <div className="grn-field-wrapper">
                                                        <label>HSN/SAC Code *</label>
                                                        <Field
                                                            name="hsnCode"
                                                            className={errors.hsnCode && touched.hsnCode ? 'error' : ''}
                                                        />
                                                        {errors.hsnCode && touched.hsnCode && (
                                                            <div className="error-message">{errors.hsnCode}</div>
                                                        )}
                                                    </div>
                                                    <div className="grn-field-wrapper">
                                                        <label>Unit *</label>
                                                        <Field
                                                            as="select"
                                                            name="unit"
                                                            className={errors.unit && touched.unit ? 'error' : ''}
                                                        >
                                                            <option value="">Select Unit</option>
                                                            {unitOptions.map(option => (
                                                                <option key={option.value} value={option.value}>
                                                                    {option.label}
                                                                </option>
                                                            ))}
                                                        </Field>
                                                        {errors.unit && touched.unit && (
                                                            <div className="error-message">{errors.unit}</div>
                                                        )}
                                                    </div>
                                                </div>

                                                <FieldArray name="items">
                                                    {({ remove, push }) => (
                                                        <div className="form-items">
                                                            {values.items.map((item, index) => {
                                                                const itemError = errors.items && errors.items[index];
                                                                const itemTouched = touched.items && touched.items[index];

                                                                return (
                                                                    <div className="item-row" key={index}>
                                                                        <div className="field-wrapper">
                                                                            <label>Item Name *</label>
                                                                            <Select
                                                                                className={`react-select-container ${itemError?.itemId ? 'error' : ''}`}
                                                                                classNamePrefix="react-select"
                                                                                options={getAvailableItems(values.items, index)}
                                                                                onChange={(selectedOption) => handleItemSelect(selectedOption, index, setFieldValue)}
                                                                                value={items.find(i => i.itemId === item.itemId) ? {
                                                                                    value: item.itemId,
                                                                                    label: item.itemName,
                                                                                    itemData: items.find(i => i.itemId === item.itemId)
                                                                                } : null}
                                                                                placeholder="Select Item"
                                                                                isSearchable={true}
                                                                                noOptionsMessage={() => "No items found"}
                                                                            />
                                                                            {itemError?.itemId && itemTouched?.itemId && (
                                                                                <div className="error-message">{itemError.itemId}</div>
                                                                            )}
                                                                        </div>

                                                                        <div className="field-wrapper">
                                                                            <label>Description</label>
                                                                            <Field
                                                                                name={`items.${index}.itemDescription`}
                                                                                placeholder="Description"
                                                                                readOnly
                                                                                className="readonly-field"
                                                                            />
                                                                        </div>

                                                                        <div className="field-wrapper">
                                                                            <label>Unit</label>
                                                                            <Field
                                                                                name={`items.${index}.unit`}
                                                                                placeholder="Unit"
                                                                                readOnly
                                                                                className="readonly-field"
                                                                            />
                                                                        </div>

                                                                        <div className="field-wrapper">
                                                                            <label>Required Qty *</label>
                                                                            <Field
                                                                                name={`items.${index}.requiredQty`}
                                                                                type="number"
                                                                                step="0.01"
                                                                                placeholder="Required Qty"
                                                                                className={itemError?.requiredQty && itemTouched?.requiredQty ? 'error' : ''}
                                                                            />
                                                                            {itemError?.requiredQty && itemTouched?.requiredQty && (
                                                                                <div className="error-message">{itemError.requiredQty}</div>
                                                                            )}
                                                                        </div>

                                                                        <div>
                                                                            <label style={{ opacity: 0 }}>Action</label>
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
                                                                    </div>
                                                                );
                                                            })}
                                                            <button
                                                                type="button"
                                                                className="add-btn"
                                                                onClick={() =>
                                                                    push({
                                                                        itemId: "",
                                                                        itemName: "",
                                                                        itemDescription: "",
                                                                        requiredQty: 0,
                                                                        unit: ""
                                                                    })
                                                                }
                                                            >
                                                                + Add Item
                                                            </button>
                                                        </div>
                                                    )}
                                                </FieldArray>

                                                <div className="form-buttons-group">
                                                    <button type="submit" className="submit-btn" disabled={isSubmitting}>
                                                        {isSubmitting ? "Submitting..." : "Submit BOM"}
                                                    </button>
                                                    <button
                                                        type="button"
                                                        className="submit-addanother-btn"
                                                        onClick={async () => {
                                                            const errors = await validationSchema.validate(values, { abortEarly: false }).catch(err => err);
                                                            if (errors.inner && errors.inner.length > 0) {
                                                                errors.inner.forEach(err => {
                                                                    toast.error(err.message);
                                                                });
                                                                return;
                                                            }
                                                            await handleSubmitAndAddAnother(values, { resetForm, setSubmitting: setIsSubmitting, setErrors: setFormErrors });
                                                        }}
                                                        disabled={isSubmitting}
                                                    >
                                                        {isSubmitting ? "Saving..." : "Submit & Add Another"}
                                                    </button>
                                                </div>
                                            </Form>
                                        );
                                    }}
                                </Formik>
                            </div>
                        )}

                        <div className="data-table">
                            <table>
                                <thead>
                                    <tr>
                                        <th>Product</th>
                                        <th>Description</th>
                                        <th>Unit</th>
                                        <th>Items Count</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {showLoader ? (
                                        <tr>
                                            <td colSpan="4" style={{ textAlign: 'center', padding: '40px' }}>
                                                <div className="table-loader"></div>
                                            </td>
                                        </tr>
                                    ) : (
                                        paginatedBOMs.map((bom) => (
                                            <tr
                                                key={bom.bomId}
                                                onClick={() => setSelectedBOM(bom)}
                                                className={selectedBOM?.bomId === bom.bomId ? "selected" : ""}
                                            >
                                                <td>{bom.productName}</td>
                                                <td>{bom.description}</td>
                                                <td>{bom.unit ? capitalizeFirstLetter(bom.unit) : 'N/A'}</td>
                                                <td>{bom.items?.length || 0}</td>
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                            </table>

                            {hasMoreBOMs && (
                                <div className="load-more-container">
                                    <button className="load-more-btn" onClick={loadMoreBOMs}>
                                        Load More
                                    </button>
                                </div>
                            )}
                        </div>
                    </>
                )}

                {/* ✅ NEW: Created Products Tab Content */}
                {activeTab === "created" && (
                    <div className="data-table">
                        <table>
                            <thead>
                                <tr>
                                    <th>Product ID</th>
                                    <th>Product Name</th>
                                    <th>Total Qty</th>
                                    <th>Available</th>
                                    <th>Unit</th>
                                    <th>Status</th>
                                    <th>Sources</th>
                                </tr>
                            </thead>
                            <tbody>
                                {loadingProduced ? (
                                    <tr>
                                        <td colSpan="7" style={{ textAlign: 'center', padding: '40px' }}>
                                            <div className="table-loader"></div>
                                        </td>
                                    </tr>
                                ) : paginatedProducedProducts.length > 0 ? (
                                    paginatedProducedProducts.map((product) => (
                                        <tr
                                            key={product.producedProductId}
                                            onClick={() => setSelectedProducedProduct(product)}
                                            className={selectedProducedProduct?.producedProductId === product.producedProductId ? "selected" : ""}
                                        >
                                            <td>{product.producedProductId}</td>
                                            <td>{product.productName}</td>
                                            <td>{product.totalQuantity}</td>
                                            <td>{product.availableQuantity}</td>
                                            <td>{product.unit ? capitalizeFirstLetter(product.unit) : 'N/A'}</td>
                                            <td>
                                                <span className={`status-badge ${product.status?.toLowerCase().replace(/\s+/g, '-')}`}>
                                                    {product.status}
                                                </span>
                                            </td>
                                            <td>{product.sourceCount}</td>
                                        </tr>
                                    ))
                                ) : (
                                    <tr>
                                        <td colSpan="7" style={{ textAlign: 'center', padding: '40px', color: '#888' }}>
                                            No produced products found
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>

                        {hasMoreProducedProducts && (
                            <div className="load-more-container">
                                <button className="load-more-btn" onClick={loadMoreProducedProducts}>
                                    Load More
                                </button>
                            </div>
                        )}
                    </div>
                )}

                <div style={{ display: "none" }}>
                    {selectedBOM && <BOMPrint bom={selectedBOM} />}
                </div>

                {selectedBOM && (
                    <BOMModal
                        bom={selectedBOM}
                        onClose={() => setSelectedBOM(null)}
                        onExport={handleExportPDF}
                        onUpdate={handleUpdateBOM}
                        onDelete={handleDeleteBOM}
                    />
                )}

                {/* ✅ NEW: Produced Product Modal */}
                {selectedProducedProduct && (
                    <ProducedProductModal
                        product={selectedProducedProduct}
                        onClose={() => setSelectedProducedProduct(null)}
                    />
                )}
            </div>
        </Navbar>
    );
};

export default Bom;