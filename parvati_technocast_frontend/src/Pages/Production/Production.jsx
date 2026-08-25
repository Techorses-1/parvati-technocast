// Production.js
import React, { useState, useEffect, useRef, useMemo } from "react";
import { toast, ToastContainer } from "react-toastify";
import {
    FaPlus, FaSearch, FaIndustry, FaBox, FaCheck, FaClock,
    FaFileExport, FaEdit, FaEye, FaTrash, FaSave, FaTimes,
    FaChevronDown, FaChevronRight, FaHistory
} from "react-icons/fa";
import Navbar from "../../Components/Sidebar/Navbar";
import "react-toastify/dist/ReactToastify.css";
import "./Production.scss";
import axios from "axios";
import * as XLSX from 'xlsx';
import Select from 'react-select';

const Production = () => {
    // ============================================
    // STATE VARIABLES
    // ============================================
    const [workOrders, setWorkOrders] = useState([]);
    const [allProductions, setAllProductions] = useState([]);
    const [isLoading, setIsLoading] = useState(false);
    const [isSaving, setIsSaving] = useState(false);
    const [searchTerm, setSearchTerm] = useState("");
    const [showForm, setShowForm] = useState(false);
    const [selectedProduction, setSelectedProduction] = useState(null);
    const [showViewModal, setShowViewModal] = useState(false);
    const [isEditing, setIsEditing] = useState(false);
    const [editData, setEditData] = useState(null);

    // Production form state
    const [productionDate, setProductionDate] = useState(new Date().toISOString().split("T")[0]);
    const [selectedWO, setSelectedWO] = useState(null);
    const [productionItems, setProductionItems] = useState([]);
    const [notes, setNotes] = useState("");
    const [summary, setSummary] = useState(null);
    const [isFullyProduced, setIsFullyProduced] = useState(false);
    const [existingProduction, setExistingProduction] = useState(null);
    const [isUpdateMode, setIsUpdateMode] = useState(false);
    const [productionHistory, setProductionHistory] = useState([]);

    // Current page for pagination
    const [currentPage, setCurrentPage] = useState(1);
    const [itemsPerPage] = useState(10);

    // ============================================
    // FETCH DATA ON LOAD
    // ============================================
    useEffect(() => {
        window.scrollTo(0, 0);
        fetchWorkOrders();
        fetchAllProductions();
    }, []);

    // ============================================
    // FETCH WORK ORDERS
    // ============================================
    const fetchWorkOrders = async () => {
        try {
            const response = await axios.get(`${import.meta.env.VITE_API_URL}/workorder/get-workorders`);
            const sortedOrders = (response.data.data || []).sort((a, b) => {
                return new Date(b.workOrderDate) - new Date(a.workOrderDate);
            });
            setWorkOrders(sortedOrders);
        } catch (error) {
            console.error("Error fetching work orders:", error);
            toast.error("Failed to load work orders");
        }
    };

    // ============================================
    // FETCH ALL PRODUCTIONS
    // ============================================
    const fetchAllProductions = async () => {
        setIsLoading(true);
        try {
            const response = await axios.get(`${import.meta.env.VITE_API_URL}/production/get-productions`);
            const productions = response.data.data || [];
            const sorted = productions.sort((a, b) => {
                return new Date(b.createdAt) - new Date(a.createdAt);
            });
            setAllProductions(sorted);
        } catch (error) {
            console.error("Error fetching productions:", error);
            toast.error("Failed to load productions");
        } finally {
            setIsLoading(false);
        }
    };

    // ============================================
    // FILTER PRODUCTIONS BY SEARCH
    // ============================================
    const filteredProductions = useMemo(() => {
        if (!searchTerm) return allProductions;
        return allProductions.filter(prod => {
            if (prod.workOrderNumber?.toLowerCase().includes(searchTerm.toLowerCase())) return true;
            if (prod.productionId?.toLowerCase().includes(searchTerm.toLowerCase())) return true;
            // Check if any item has product name matching search
            if (prod.items?.some(item => item.productName?.toLowerCase().includes(searchTerm.toLowerCase()))) return true;
            // Check if any history date matches
            if (prod.items?.some(item =>
                item.productionHistory?.some(h => h.date?.includes(searchTerm))
            )) return true;
            return false;
        });
    }, [searchTerm, allProductions]);

    // Pagination
    const paginatedProductions = useMemo(() => {
        const startIndex = (currentPage - 1) * itemsPerPage;
        return filteredProductions.slice(0, startIndex + itemsPerPage);
    }, [filteredProductions, currentPage, itemsPerPage]);

    const hasMoreProductions = useMemo(() => {
        return currentPage * itemsPerPage < filteredProductions.length;
    }, [currentPage, itemsPerPage, filteredProductions.length]);

    const loadMoreProductions = () => {
        setCurrentPage(prev => prev + 1);
    };

    // ============================================
    // WORK ORDER SELECTION HANDLER
    // ============================================
    const handleWorkOrderSelect = async (selectedOption) => {
        setSelectedWO(selectedOption);
        if (!selectedOption) {
            setProductionItems([]);
            setSummary(null);
            setIsFullyProduced(false);
            setExistingProduction(null);
            setIsUpdateMode(false);
            setProductionHistory([]);
            return;
        }

        const workOrderNumber = selectedOption.value;
        setIsLoading(true);
        setProductionItems([]);
        setSummary(null);
        setIsFullyProduced(false);
        setExistingProduction(null);
        setIsUpdateMode(false);
        setProductionHistory([]);

        try {
            // Get work order data (which also returns production if exists)
            const response = await axios.get(
                `${import.meta.env.VITE_API_URL}/production/get-workorder-production-data/${workOrderNumber}`
            );

            const data = response.data.data;
            setSummary(data.summary);
            setIsFullyProduced(data.isFullyProduced || false);
            setProductionHistory(data.productionHistory || []);

            // Check if production exists
            if (data.hasProduction) {
                setExistingProduction({ productionId: data.productionId });
                setIsUpdateMode(true);
                toast.info(`Production exists for this Work Order. You can add more entries.`);
            } else {
                setExistingProduction(null);
                setIsUpdateMode(false);
            }

            // Prepare production items
            const items = data.items.map(item => ({
                bomId: item.bomId,
                productName: item.productName,
                description: item.description,
                hsn: item.hsn,
                unit: item.unit,
                totalQuantity: item.totalQuantity,
                fromProducedStock: item.fromProducedStock,
                toManufacture: item.toManufacture,
                producedSoFar: item.producedSoFar,
                remaining: item.remaining,
                producedToday: 0,
                isFromStock: item.fromProducedStock > 0,
                canProduce: item.remaining > 0 && !item.isCompleted,
                isCompleted: item.isCompleted,
                productionHistory: item.productionHistory || []
            }));

            // Check if production already exists for this date
            const existingForDate = data.productionHistory?.find(h => h.date === productionDate);
            if (existingForDate) {
                // Pre-fill with existing values
                items.forEach(item => {
                    const histItem = item.productionHistory?.find(h => h.date === productionDate);
                    if (histItem) {
                        item.producedToday = histItem.producedToday || 0;
                    }
                });
                setNotes(existingForDate.notes || "");
                setIsUpdateMode(true);
            } else {
                // Reset producedToday to 0
                items.forEach(item => {
                    item.producedToday = 0;
                });
                setNotes("");
            }

            setProductionItems(items);

        } catch (error) {
            console.error("Error fetching production data:", error);
            toast.error(error.response?.data?.message || "Failed to load production data");
        } finally {
            setIsLoading(false);
        }
    };

    // ============================================
    // HANDLE DATE CHANGE
    // ============================================
    const handleDateChange = async (e) => {
        const newDate = e.target.value;
        setProductionDate(newDate);
        setExistingProduction(null);
        setIsUpdateMode(false);

        if (!selectedWO) return;

        // Check if production exists for this date in the history
        const existingForDate = productionHistory.find(h => h.date === newDate);
        if (existingForDate) {
            setIsUpdateMode(true);
            toast.info(`Production entry exists for ${newDate}. You can update it.`);

            // Pre-fill items with existing data
            const updatedItems = productionItems.map(item => {
                const histItem = item.productionHistory?.find(h => h.date === newDate);
                if (histItem) {
                    return { ...item, producedToday: histItem.producedToday || 0 };
                }
                return { ...item, producedToday: 0 };
            });
            setProductionItems(updatedItems);
            setNotes(existingForDate.notes || "");
        } else {
            setIsUpdateMode(false);
            const resetItems = productionItems.map(item => ({
                ...item,
                producedToday: 0
            }));
            setProductionItems(resetItems);
            setNotes("");
        }
    };

    // ============================================
    // HANDLE QUANTITY CHANGE - ALLOWS DECIMALS
    // ============================================
    const handleQuantityChange = (index, value) => {
        const newItems = [...productionItems];
        const item = newItems[index];

        let numValue = parseFloat(value) || 0;
        if (numValue < 0) numValue = 0;

        if (numValue > item.remaining) {
            toast.warning(`⚠️ Cannot exceed remaining quantity (${item.remaining}). Adjusted automatically.`, {
                autoClose: 4000
            });
            numValue = item.remaining; // ✅ clamp to max allowed
        }

        item.producedToday = numValue;
        setProductionItems(newItems);
    };

    // ============================================
    // HANDLE SAVE PRODUCTION (CREATE OR UPDATE)
    // ============================================
    const handleSaveProduction = async () => {
        const hasProduction = productionItems.some(item => item.producedToday > 0);

        if (!hasProduction) {
            toast.error("Please add at least one item with production quantity");
            return;
        }

        setIsSaving(true);

        try {
            const payload = {
                workOrderNumber: selectedWO.value,
                productionDate: productionDate,
                items: productionItems.map(item => ({
                    bomId: item.bomId,
                    producedToday: item.producedToday
                })),
                notes: notes,
                createdBy: "Admin"
            };

            const response = await axios.post(
                `${import.meta.env.VITE_API_URL}/production/save-production`,
                payload
            );

            toast.success(response.data.message || `Production saved successfully for ${productionDate}!`);

            // Reset form
            setProductionItems(prev => prev.map(item => ({
                ...item,
                producedToday: 0
            })));
            setNotes("");
            setShowForm(false);
            setSelectedWO(null);
            setExistingProduction(null);
            setIsUpdateMode(false);

            await fetchAllProductions();

        } catch (error) {
            console.error("Error saving production:", error);
            toast.error(error.response?.data?.message || "Failed to save production");
        } finally {
            setIsSaving(false);
        }
    };

    // ============================================
    // HANDLE VIEW PRODUCTION
    // ============================================
    const handleViewProduction = (production) => {
        setSelectedProduction(production);
        setEditData(JSON.parse(JSON.stringify(production)));
        setIsEditing(false);
        setShowViewModal(true);
    };

    // ============================================
    // HANDLE EDIT PRODUCTION IN MODAL
    // ============================================
    const handleEditProduction = () => {
        setIsEditing(true);
    };

    // ============================================
    // HANDLE QUANTITY CHANGE IN MODAL
    // ============================================
    const handleModalQuantityChange = (itemIndex, historyIndex, value) => {
        const newEditData = JSON.parse(JSON.stringify(editData));
        let numValue = parseFloat(value) || 0;
        if (numValue < 0) numValue = 0;

        const item = newEditData.items[itemIndex];
        const toManufacture = item.toManufacture;

        // Calculate total produced from all history entries
        let totalProduced = 0;
        item.productionHistory.forEach((h, idx) => {
            if (idx !== historyIndex) {
                totalProduced += h.producedToday || 0;
            }
        });
        totalProduced += numValue;

        if (totalProduced > toManufacture) {
            toast.error(`⚠️ Cannot exceed ${toManufacture}. Total would exceed Work Order quantity!`);
            numValue = Math.max(0, toManufacture - (item.productionHistory.reduce((sum, h, idx) =>
                idx !== historyIndex ? sum + (h.producedToday || 0) : sum, 0
            )));
        }

        newEditData.items[itemIndex].productionHistory[historyIndex].producedToday = numValue;

        // Recalculate totals
        const newTotalProduced = newEditData.items[itemIndex].productionHistory.reduce((sum, h) => sum + (h.producedToday || 0), 0);
        newEditData.items[itemIndex].totalProduced = newTotalProduced;
        newEditData.items[itemIndex].remaining = Math.max(0, newEditData.items[itemIndex].toManufacture - newTotalProduced);

        // Recalculate summary
        let summaryTotalProduced = 0;
        let summaryTotalRemaining = 0;
        newEditData.items.forEach(i => {
            summaryTotalProduced += i.totalProduced || 0;
            summaryTotalRemaining += i.remaining || 0;
        });
        newEditData.summary.totalProduced = summaryTotalProduced;
        newEditData.summary.totalRemaining = summaryTotalRemaining;
        newEditData.summary.isFullyProduced = summaryTotalRemaining === 0;

        setEditData(newEditData);
    };

    // ============================================
    // HANDLE SAVE EDIT IN MODAL
    // ============================================
    const handleSaveEdit = async () => {
        setIsSaving(true);
        try {
            // For each item, update the production history
            for (const item of editData.items) {
                for (const history of item.productionHistory) {
                    const payload = {
                        workOrderNumber: editData.workOrderNumber,
                        productionDate: history.date,
                        items: [{
                            bomId: item.bomId,
                            producedToday: history.producedToday
                        }],
                        notes: history.notes || "",
                        createdBy: "Admin"
                    };

                    await axios.post(
                        `${import.meta.env.VITE_API_URL}/production/save-production`,
                        payload
                    );
                }
            }

            toast.success("All production entries updated successfully!");
            setShowViewModal(false);
            setIsEditing(false);
            await fetchAllProductions();

        } catch (error) {
            console.error("Error updating productions:", error);
            toast.error(error.response?.data?.message || "Failed to update productions");
        } finally {
            setIsSaving(false);
        }
    };

    // ============================================
    // HANDLE DELETE SPECIFIC DATE
    // ============================================
    const handleDeleteDate = async (workOrderNumber, date) => {
        if (!window.confirm(`Are you sure you want to delete production for ${date}?`)) return;

        try {
            await axios.delete(
                `${import.meta.env.VITE_API_URL}/production/delete-production-date/${workOrderNumber}/${date}`
            );
            toast.success(`Production for ${date} deleted successfully!`);
            setShowViewModal(false);
            await fetchAllProductions();
        } catch (error) {
            console.error("Error deleting production date:", error);
            toast.error("Failed to delete production");
        }
    };

    // ============================================
    // HANDLE DELETE ENTIRE PRODUCTION
    // ============================================
    const handleDeleteProduction = async (workOrderNumber) => {
        if (!window.confirm(`Are you sure you want to delete ALL production data for ${workOrderNumber}?`)) return;

        try {
            await axios.delete(
                `${import.meta.env.VITE_API_URL}/production/delete-production/${workOrderNumber}`
            );
            toast.success(`Production for ${workOrderNumber} deleted successfully!`);
            setShowViewModal(false);
            await fetchAllProductions();
        } catch (error) {
            console.error("Error deleting production:", error);
            toast.error("Failed to delete production");
        }
    };

    // ============================================
    // HANDLE EXPORT TO EXCEL
    // ============================================
    const handleExportExcel = () => {
        if (allProductions.length === 0) {
            toast.warn("No data to export");
            return;
        }

        const data = allProductions.map((prod, index) => ({
            'S.No': index + 1,
            'Production ID': prod.productionId,
            'Work Order': prod.workOrderNumber,
            'Total Items': prod.summary?.totalItems || 0,
            'Total Produced': prod.summary?.totalProduced || 0,
            'Total Remaining': prod.summary?.totalRemaining || 0,
            'Total History Entries': prod.items?.reduce((sum, i) => sum + (i.productionHistory?.length || 0), 0) || 0,
            'Notes': prod.notes || '-'
        }));

        const worksheet = XLSX.utils.json_to_sheet(data);
        const workbook = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(workbook, worksheet, "Production");
        XLSX.writeFile(workbook, `all_productions.xlsx`);
        toast.success("Exported successfully!");
    };

    // ============================================
    // RENDER COMPONENT
    // ============================================
    return (
        <Navbar>
            <ToastContainer position="top-center" autoClose={3000} />
            <div className="production-container">
                <div className="page-header">
                    <h2>Production Tracking</h2>
                    <div className="right-section">
                        <div className="search-container">
                            <FaSearch className="search-icon" />
                            <input
                                type="text"
                                placeholder="Search by WO, Product, Date..."
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                            />
                        </div>
                        <div className="action-buttons-group">
                            <button className="export-all-btn" onClick={handleExportExcel}>
                                <FaFileExport /> Export All
                            </button>
                            <button className="add-btn" onClick={() => setShowForm(!showForm)}>
                                <FaPlus /> {showForm ? "Close Form" : "Create Production"}
                            </button>
                        </div>
                    </div>
                </div>

                {/* ============================================
                PRODUCTION FORM
                ============================================ */}
                {showForm && (
                    <div className="production-form-container">
                        <div className="form-header">
                            <h3>{isUpdateMode ? "Add Production Entry" : "Create Production Entry"}</h3>
                            {existingProduction && (
                                <span className="update-badge">WO has production: {existingProduction?.productionId}</span>
                            )}
                        </div>

                        <div className="form-row-2cols">
                            <div className="field-wrapper">
                                <label>Select Work Order *</label>
                                <Select
                                    className="react-select-container"
                                    classNamePrefix="react-select"
                                    options={workOrders.map(order => ({
                                        value: order.workOrderNumber,
                                        label: `${order.workOrderNumber} - ${order.receiver?.companyName || 'N/A'}`
                                    }))}
                                    onChange={handleWorkOrderSelect}
                                    value={selectedWO}
                                    placeholder="Select Work Order"
                                    isSearchable={true}
                                    noOptionsMessage={() => "No work orders found"}
                                />
                            </div>
                            <div className="field-wrapper">
                                <label>Production Date *</label>
                                <input
                                    type="date"
                                    value={productionDate}
                                    onChange={handleDateChange}
                                    className="date-input"
                                />
                            </div>
                        </div>

                        {selectedWO && !isLoading && (
                            <>
                                {summary && (
                                    <div className="wo-summary-badges">
                                        <span className="badge total">Total Items: {summary.totalItems}</span>
                                        <span className="badge stock">Stock: {summary.totalFromStock}</span>
                                        <span className="badge manufacture">To Make: {summary.totalToManufacture}</span>
                                        <span className="badge produced">Produced: {summary.totalProduced}</span>
                                        <span className="badge remaining">Remaining: {summary.totalRemaining}</span>
                                    </div>
                                )}

                                <div className="production-items-table">
                                    <h4>{isUpdateMode ? `Update Production for ${productionDate}` : `Today's Production Entry`}</h4>
                                    {isFullyProduced ? (
                                        <div className="fully-produced-message-small">
                                            <FaCheck color="#28a745" /> All items fully produced!
                                        </div>
                                    ) : (
                                        <table>
                                            <thead>
                                                <tr>
                                                    <th>#</th>
                                                    <th>Product</th>
                                                    <th>From Stock</th>
                                                    <th>To Manufacture</th>
                                                    <th>Produced So Far</th>
                                                    <th>Remaining</th>
                                                    <th>Produced Today</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {productionItems.map((item, index) => {
                                                    const showInput = item.toManufacture > 0 && item.remaining > 0;
                                                    const isStockItem = item.fromProducedStock > 0;

                                                    return (
                                                        <tr key={item.bomId}>
                                                            <td>{index + 1}</td>
                                                            <td>
                                                                <div className="product-info">
                                                                    <strong>{item.productName}</strong>
                                                                    <small>{item.description}</small>
                                                                </div>
                                                            </td>
                                                            <td className="stock-qty">
                                                                {isStockItem ? (
                                                                    <span className="stock-badge">
                                                                        <FaBox /> {item.fromProducedStock} {item.unit}
                                                                    </span>
                                                                ) : (
                                                                    <span className="no-stock">-</span>
                                                                )}
                                                            </td>
                                                            <td className="manufacture-qty">
                                                                {item.toManufacture} {item.unit}
                                                            </td>
                                                            <td className="produced-so-far">
                                                                {item.producedSoFar} {item.unit}
                                                            </td>
                                                            <td className="remaining-qty">
                                                                <span className={item.remaining === 0 ? 'completed' : ''}>
                                                                    {item.remaining} {item.unit}
                                                                </span>
                                                            </td>
                                                            <td className="today-input">
                                                                {showInput ? (
                                                                    <input
                                                                        type="number"
                                                                        min="0"
                                                                        step="any"
                                                                        value={item.producedToday || 0}
                                                                        onChange={(e) => handleQuantityChange(index, e.target.value)}
                                                                        className="production-input"
                                                                        placeholder="Enter qty"
                                                                    />
                                                                ) : item.remaining === 0 ? (
                                                                    <span className="completed-label">✅ Done</span>
                                                                ) : (
                                                                    <span className="readonly-label">-</span>
                                                                )}
                                                            </td>
                                                        </tr>
                                                    );
                                                })}
                                            </tbody>
                                        </table>
                                    )}
                                </div>

                                <div className="production-actions">
                                    <div className="field-wrapper">
                                        <label>Notes</label>
                                        <input
                                            type="text"
                                            placeholder="Add notes (optional)"
                                            value={notes}
                                            onChange={(e) => setNotes(e.target.value)}
                                            className="notes-input"
                                        />
                                    </div>
                                    <div className="action-buttons">
                                        <button
                                            className="save-production-btn"
                                            onClick={handleSaveProduction}
                                            disabled={isSaving || isFullyProduced}
                                        >
                                            {isSaving ? (
                                                <>
                                                    <div className="button-loader"></div>
                                                    Saving...
                                                </>
                                            ) : isUpdateMode ? (
                                                'Add Production'
                                            ) : (
                                                'Save Production'
                                            )}
                                        </button>
                                        <button
                                            className="cancel-btn"
                                            onClick={() => {
                                                setShowForm(false);
                                                setSelectedWO(null);
                                                setIsUpdateMode(false);
                                                setExistingProduction(null);
                                            }}
                                        >
                                            <FaTimes /> Cancel
                                        </button>
                                    </div>
                                </div>
                            </>
                        )}

                        {isLoading && (
                            <div className="loading-container-small">
                                <div className="spinner-small"></div>
                                <p>Loading...</p>
                            </div>
                        )}
                    </div>
                )}

                {/* ============================================
                PRODUCTIONS LIST - TABLE FORMAT
                ============================================ */}
                <div className="productions-list">
                    {isLoading && allProductions.length === 0 ? (
                        <div className="loading-container">
                            <div className="spinner"></div>
                            <p>Loading productions...</p>
                        </div>
                    ) : filteredProductions.length === 0 ? (
                        <div className="no-data">
                            <FaIndustry size={50} color="#ccc" />
                            <p>No production entries found</p>
                            <button className="add-btn" onClick={() => setShowForm(true)}>
                                <FaPlus /> Create First Production
                            </button>
                        </div>
                    ) : (
                        <div className="productions-table-wrapper">
                            <table className="productions-table">
                                <thead>
                                    <tr>
                                        <th>Production ID</th>
                                        <th>Work Order</th>
                                        <th>Company</th>
                                        <th>Total Items</th>
                                        <th>Total Produced</th>
                                        <th>Total Remaining</th>
                                        <th>History</th>
                                        <th>Actions</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {paginatedProductions.map((prod) => {
                                        const totalHistory = prod.items?.reduce((sum, i) => sum + (i.productionHistory?.length || 0), 0) || 0;
                                        const workOrder = workOrders.find(wo => wo.workOrderNumber === prod.workOrderNumber);
                                        const companyName = workOrder?.receiver?.companyName || 'N/A';

                                        return (
                                            <tr key={prod.productionId}>
                                                <td><strong>{prod.productionId}</strong></td>
                                                <td>{prod.workOrderNumber}</td>
                                                <td>{companyName}</td>
                                                <td>{prod.summary?.totalItems || 0}</td>
                                                <td>{prod.summary?.totalProduced || 0}</td>
                                                <td className={prod.summary?.totalRemaining === 0 ? 'completed-text' : ''}>
                                                    {prod.summary?.totalRemaining || 0}
                                                </td>
                                                <td>
                                                    <span className="history-badge">
                                                        <FaHistory /> {totalHistory} entries
                                                    </span>
                                                </td>
                                                <td>
                                                    <button
                                                        className="view-btn-small"
                                                        onClick={() => handleViewProduction(prod)}
                                                    >
                                                        <FaEye /> View
                                                    </button>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    )}

                    {hasMoreProductions && (
                        <div className="load-more-container">
                            <button className="load-more-btn" onClick={loadMoreProductions}>
                                Load More
                            </button>
                        </div>
                    )}
                </div>

                {/* ============================================
                VIEW/EDIT MODAL
                ============================================ */}
                {showViewModal && selectedProduction && (
                    <div className="modal-overlay" onClick={() => setShowViewModal(false)}>
                        <div className="modal-content production-view-modal" onClick={e => e.stopPropagation()}>
                            <div className="modal-header">
                                <div className="modal-title">
                                    Production: {selectedProduction.productionId}
                                    <span className="wo-number-label">({selectedProduction.workOrderNumber})</span>
                                    {isEditing && <span className="editing-badge"> (Editing)</span>}
                                </div>
                                <button className="modal-close" onClick={() => setShowViewModal(false)}>
                                    &times;
                                </button>
                            </div>

                            <div className="modal-body">
                                <div className="wo-details">
                                    <div className="detail-row">
                                        <span className="label">Work Order:</span>
                                        <span className="value">{selectedProduction.workOrderNumber}</span>
                                    </div>
                                    <div className="detail-row">
                                        <span className="label">Total Items:</span>
                                        <span className="value">{selectedProduction.summary?.totalItems || 0}</span>
                                    </div>
                                    <div className="detail-row">
                                        <span className="label">Total Produced:</span>
                                        <span className="value">{selectedProduction.summary?.totalProduced || 0}</span>
                                    </div>
                                    <div className="detail-row">
                                        <span className="label">Total Remaining:</span>
                                        <span className="value completed-text">{selectedProduction.summary?.totalRemaining || 0}</span>
                                    </div>
                                </div>

                                <div className="items-section">
                                    <h4>Production Items & History</h4>
                                    <table>
                                        <thead>
                                            <tr>
                                                <th>Product</th>
                                                <th>From Stock</th>
                                                <th>To Manufacture</th>
                                                <th>Total Produced</th>
                                                <th>Remaining</th>
                                                <th>History</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {(isEditing ? editData : selectedProduction).items?.map((item, itemIndex) => {
                                                const isStockItem = item.fromProducedStock > 0;
                                                const histories = item.productionHistory || [];

                                                return (
                                                    <React.Fragment key={item.bomId}>
                                                        <tr className="item-main-row">
                                                            <td>
                                                                <strong>{item.productName}</strong>
                                                                <small>{item.description}</small>
                                                            </td>
                                                            <td>
                                                                {isStockItem ? (
                                                                    <span className="stock-badge">
                                                                        <FaBox /> {item.fromProducedStock} {item.unit}
                                                                    </span>
                                                                ) : (
                                                                    <span className="no-stock">-</span>
                                                                )}
                                                            </td>
                                                            <td>{item.toManufacture} {item.unit}</td>
                                                            <td>{item.totalProduced || 0} {item.unit}</td>
                                                            <td className={item.remaining === 0 ? 'completed-text' : ''}>
                                                                {item.remaining || 0} {item.unit}
                                                            </td>
                                                            <td>
                                                                <span className="history-badge">
                                                                    <FaHistory /> {histories.length}
                                                                </span>
                                                            </td>
                                                        </tr>
                                                        {histories.length > 0 && (
                                                            <tr className="history-row">
                                                                <td colSpan="6">
                                                                    <div className="history-list">
                                                                        <table className="history-sub-table">
                                                                            <thead>
                                                                                <tr>
                                                                                    <th>Date</th>
                                                                                    <th>Produced Today</th>
                                                                                    {isEditing && <th>Action</th>}
                                                                                </tr>
                                                                            </thead>
                                                                            <tbody>
                                                                                {histories.map((history, histIndex) => (
                                                                                    <tr key={histIndex}>
                                                                                        <td>{history.date}</td>
                                                                                        <td>
                                                                                            {isEditing ? (
                                                                                                <input
                                                                                                    type="number"
                                                                                                    min="0"
                                                                                                    step="any"
                                                                                                    value={history.producedToday || 0}
                                                                                                    onChange={(e) => handleModalQuantityChange(itemIndex, histIndex, e.target.value)}
                                                                                                    className="edit-input"
                                                                                                />
                                                                                            ) : (
                                                                                                <span className="produced-value">
                                                                                                    {history.producedToday || 0} {item.unit}
                                                                                                </span>
                                                                                            )}
                                                                                        </td>
                                                                                        {isEditing && (
                                                                                            <td>
                                                                                                <button
                                                                                                    className="delete-history-btn"
                                                                                                    onClick={() => {
                                                                                                        const newHistories = editData.items[itemIndex].productionHistory.filter((_, idx) => idx !== histIndex);
                                                                                                        editData.items[itemIndex].productionHistory = newHistories;
                                                                                                        // Recalculate totals
                                                                                                        const newTotal = newHistories.reduce((sum, h) => sum + (h.producedToday || 0), 0);
                                                                                                        editData.items[itemIndex].totalProduced = newTotal;
                                                                                                        editData.items[itemIndex].remaining = Math.max(0, editData.items[itemIndex].toManufacture - newTotal);
                                                                                                        setEditData({ ...editData });
                                                                                                    }}
                                                                                                >
                                                                                                    <FaTrash />
                                                                                                </button>
                                                                                            </td>
                                                                                        )}
                                                                                    </tr>
                                                                                ))}
                                                                            </tbody>
                                                                        </table>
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
                            </div>

                            <div className="modal-footer">
                                {isEditing ? (
                                    <>
                                        <button
                                            className="delete-btn"
                                            onClick={() => handleDeleteProduction(selectedProduction.workOrderNumber)}
                                        >
                                            <FaTrash /> Delete All
                                        </button>
                                        <button className="cancel-btn" onClick={() => setIsEditing(false)}>
                                            <FaTimes /> Cancel
                                        </button>
                                        <button className="save-btn" onClick={handleSaveEdit} disabled={isSaving}>
                                            {isSaving ? (
                                                <>
                                                    <div className="button-loader"></div>
                                                    Saving...
                                                </>
                                            ) : (
                                                <>
                                                    <FaSave /> Save Changes
                                                </>
                                            )}
                                        </button>
                                    </>
                                ) : (
                                    <>
                                        <button
                                            className="delete-btn"
                                            onClick={() => handleDeleteProduction(selectedProduction.workOrderNumber)}
                                        >
                                            <FaTrash /> Delete All
                                        </button>
                                        <button className="edit-btn" onClick={handleEditProduction}>
                                            <FaEdit /> Edit
                                        </button>
                                    </>
                                )}
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </Navbar>
    );
};

export default Production;