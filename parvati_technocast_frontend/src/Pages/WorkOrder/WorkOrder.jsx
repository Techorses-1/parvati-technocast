import React, { useState, useEffect, useRef, useMemo } from "react";
import { toast, ToastContainer } from "react-toastify";
import { FaPlus, FaFileExcel, FaSearch, FaBox, FaIndustry } from "react-icons/fa";
import Navbar from "../../Components/Sidebar/Navbar";
import WorkOrderPrint from "./WorkOrderPrint";
import "react-toastify/dist/ReactToastify.css";
import "./WorkOrder.scss";
import axios from "axios";
import * as XLSX from 'xlsx';
import { useInventory } from '../../Components/contexts/InventoryContext';
import {
    WorkOrderForm,
    WorkOrderModal,
    AddCustomerModal,
    CancelWorkOrderModal
} from "./WorkOrderModals";

const WorkOrder = () => {
    const { calculateStock } = useInventory();
    const [workOrders, setWorkOrders] = useState([]);
    const [showForm, setShowForm] = useState(false);
    const [selectedWorkOrder, setSelectedWorkOrder] = useState(null);
    const [purchaseOrders, setPurchaseOrders] = useState([]);
    const [customers, setCustomers] = useState([]);
    const [isLoading, setIsLoading] = useState(false);
    const [bomProducts, setBomProducts] = useState([]);
    const [inventoryItems, setInventoryItems] = useState([]);
    const [searchTerm, setSearchTerm] = useState("");
    const [debouncedSearch, setDebouncedSearch] = useState("");
    const [showLoader, setShowLoader] = useState(false);
    const [showAddCustomerModal, setShowAddCustomerModal] = useState(false);
    const loaderTimeoutRef = useRef(null);

    const [currentPage, setCurrentPage] = useState(1);
    const [itemsPerPage, setItemsPerPage] = useState(10);

    useEffect(() => {
        window.scrollTo(0, 0);
    }, []);

    useEffect(() => {
        if (loaderTimeoutRef.current) {
            clearTimeout(loaderTimeoutRef.current);
        }

        if (searchTerm.trim()) {
            loaderTimeoutRef.current = setTimeout(() => {
                setShowLoader(true);
            }, 300);

            const searchTimeout = setTimeout(() => {
                if (loaderTimeoutRef.current) {
                    clearTimeout(loaderTimeoutRef.current);
                }
                setDebouncedSearch(searchTerm.trim().toLowerCase());
                setCurrentPage(1);
                setShowLoader(false);
            }, 300);

            return () => {
                clearTimeout(searchTimeout);
                if (loaderTimeoutRef.current) {
                    clearTimeout(loaderTimeoutRef.current);
                }
                setShowLoader(false);
            };
        } else {
            setDebouncedSearch("");
            setCurrentPage(1);
            setShowLoader(false);
        }
    }, [searchTerm]);

    const filteredWorkOrders = useMemo(() => {
        if (!debouncedSearch) return workOrders;

        return workOrders.filter(order => {
            if (order.workOrderNumber?.toLowerCase().includes(debouncedSearch)) return true;
            if (order.workOrderDate?.toLowerCase().includes(debouncedSearch)) return true;
            if (order.receiver?.name?.toLowerCase().includes(debouncedSearch)) return true;
            if (order.receiver?.companyName?.toLowerCase().includes(debouncedSearch)) return true;
            if (order.items?.some(item => item.name?.toLowerCase().includes(debouncedSearch))) return true;
            return false;
        });
    }, [debouncedSearch, workOrders]);

    const paginatedWorkOrders = useMemo(() => {
        if (debouncedSearch) return filteredWorkOrders;
        const startIndex = (currentPage - 1) * itemsPerPage;
        return filteredWorkOrders.slice(0, startIndex + itemsPerPage);
    }, [filteredWorkOrders, currentPage, itemsPerPage, debouncedSearch]);

    const hasMoreWorkOrders = useMemo(() => {
        return debouncedSearch ? false : currentPage * itemsPerPage < filteredWorkOrders.length;
    }, [currentPage, itemsPerPage, filteredWorkOrders.length, debouncedSearch]);

    const loadMoreWorkOrders = () => {
        setCurrentPage(prev => prev + 1);
    };

    const fetchWorkOrderData = async () => {
        try {
            const response = await axios.get(`${import.meta.env.VITE_API_URL}/workorder/get-workorders`);
            const sortedWorkOrders = (response.data.data || []).sort((a, b) => {
                const dateDiff = new Date(b.workOrderDate) - new Date(a.workOrderDate);
                if (dateDiff !== 0) return dateDiff;
                return b.workOrderNumber.localeCompare(a.workOrderNumber);
            });
            setWorkOrders(sortedWorkOrders);
        } catch (error) {
            console.error("Error fetching work orders:", error);
            toast.error("Failed to load work orders");
        }
    };

    useEffect(() => {
        const fetchData = async () => {
            setIsLoading(true);
            try {
                await Promise.all([
                    fetchWorkOrderData(),
                    axios.get(`${import.meta.env.VITE_API_URL}/po/get-pos`).then(res =>
                        setPurchaseOrders(res.data.data || [])
                    ),
                    axios.get(`${import.meta.env.VITE_API_URL}/customer/get-customers`).then(res => {
                        const sortedCustomers = (res.data || []).sort((a, b) =>
                            new Date(b.createdAt || b.date || Date.now()) - new Date(a.createdAt || a.date || Date.now())
                        );
                        setCustomers(sortedCustomers);
                    }),
                    axios.get(`${import.meta.env.VITE_API_URL}/bom/get-boms`).then(res =>
                        setBomProducts(res.data.data || [])
                    ),
                    axios.get(`${import.meta.env.VITE_API_URL}/items/get-items`).then(res =>
                        setInventoryItems(res.data || [])
                    )
                ]);
            } catch (error) {
                toast.error("Failed to fetch data");
                console.error("Error fetching data:", error);
            } finally {
                setIsLoading(false);
            }
        };
        fetchData();
    }, []);

    const checkInventory = async (productName, quantityToMake) => {
        try {
            const productBOM = bomProducts.find(bom => bom.productName === productName);
            if (!productBOM) return { canProduce: false, message: "No BOM found" };

            const inventoryResponse = await axios.get(`${import.meta.env.VITE_API_URL}/inventory/get-inventory`);
            const inventoryItems = inventoryResponse.data.data || [];

            const requirements = productBOM.items.map(bomItem => {
                const totalNeeded = bomItem.requiredQty * quantityToMake;
                const inventoryItem = inventoryItems.find(item => item.itemName === bomItem.itemName);
                const availableQty = inventoryItem ? inventoryItem.currentStock : 0;
                return {
                    component: bomItem.itemName,
                    neededPerUnit: bomItem.requiredQty,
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
                        missingItems.map(i => `${i.component} (Need ${i.totalNeeded}, Have ${i.available})`).join(", "),
                    details: requirements
                };
            }

            return {
                canProduce: true,
                message: "All materials available",
                details: requirements
            };
        } catch (error) {
            console.error("Error checking inventory:", error);
            return { canProduce: false, message: "Error checking inventory availability" };
        }
    };

    const checkProducedStockAvailability = async (bomId, requestedQty, producedProductId, currentAllocated = 0) => {
        try {
            const response = await axios.get(
                `${import.meta.env.VITE_API_URL}/workorder/check-produced-stock/${bomId}`
            );
            const stockData = response.data.data;

            if (!stockData.hasStock) {
                return { available: false, message: "No stock available" };
            }

            const totalAvailable = stockData.availableQuantity + currentAllocated;

            if (requestedQty > totalAvailable) {
                return {
                    available: false,
                    message: `Only ${totalAvailable} units available (${stockData.availableQuantity} free + ${currentAllocated} already allocated to this WO)`
                };
            }

            return { available: true, availableQty: totalAvailable };
        } catch (error) {
            console.error("Error checking produced stock availability:", error);
            return { available: false, message: "Error checking stock" };
        }
    };

    const handleUpdateWorkOrder = async (updatedWorkOrder) => {
        try {
            const missingBomItems = updatedWorkOrder.items.filter(item => !item.bomId);
            if (missingBomItems.length > 0) {
                toast.error("Some items are missing product selection. Please select products for all items.");
                throw new Error("Missing BOM IDs");
            }

            const originalWO = workOrders.find(wo => wo.workOrderNumber === updatedWorkOrder.workOrderNumber);

            for (const item of updatedWorkOrder.items) {
                const originalItem = originalWO?.items?.find(i => i.bomId === item.bomId);
                const originalStock = originalItem?.fromProducedStock || 0;
                const newStock = item.fromProducedStock || 0;
                const stockDiff = newStock - originalStock;

                const originalManufactured = (originalItem?.quantity || 0) - originalStock;
                const newManufactured = (item.quantity || 0) - newStock;
                const manufacturedDiff = newManufactured - originalManufactured;

                if (stockDiff > 0) {
                    const stockCheck = await checkProducedStockAvailability(
                        item.bomId,
                        newStock,
                        item.producedProductId || originalItem?.producedProductId,
                        originalStock
                    );

                    if (!stockCheck.available) {
                        toast.error(`${item.name}: ${stockCheck.message}`, {
                            autoClose: false,
                            closeOnClick: false,
                            draggable: false,
                            closeButton: true
                        });
                        throw new Error("Insufficient produced stock");
                    }
                }

                if (manufacturedDiff > 0) {
                    const inventoryCheck = await checkInventory(item.name, manufacturedDiff);
                    if (!inventoryCheck.canProduce) {
                        toast.error(`${item.name}: ${inventoryCheck.message}`, {
                            autoClose: false,
                            closeOnClick: false,
                            draggable: false,
                            closeButton: true
                        });
                        throw new Error("Insufficient inventory");
                    }
                }
            }

            const { createdAt, updatedAt, workOrderNumber, ...updateData } = updatedWorkOrder;
            updateData.workOrderDate = updatedWorkOrder.workOrderDate;

            const response = await axios.put(
                `${import.meta.env.VITE_API_URL}/workorder/update-workorder/${updatedWorkOrder.workOrderNumber}`,
                updateData
            );

            const updatedWO = response.data.data;

            setWorkOrders(prev =>
                prev.map(wo =>
                    wo.workOrderNumber === updatedWorkOrder.workOrderNumber ? updatedWO : wo
                )
            );

            if (selectedWorkOrder && selectedWorkOrder.workOrderNumber === updatedWorkOrder.workOrderNumber) {
                setSelectedWorkOrder(updatedWO);
            }

            if (response.data.summary) {
                const { stockChanges, inventoryChanges } = response.data.summary;
                if (stockChanges.length > 0 || inventoryChanges.length > 0) {
                    toast.success(`Work order updated! Stock: ${stockChanges.length} changes, Inventory: ${inventoryChanges.length} changes.`);
                } else {
                    toast.success("Work order updated successfully!");
                }
            } else {
                toast.success("Work order updated successfully!");
            }

            return updatedWO;
        } catch (error) {
            console.error("Error updating work order:", error);
            if (error.message !== "Insufficient inventory" && error.message !== "Missing BOM IDs" && error.message !== "Insufficient produced stock") {
                toast.error(error.response?.data?.message || "Error updating work order");
            }
            throw error;
        }
    };

    const handleDeleteWorkOrder = async (workOrderNumber) => {
        try {
            await axios.delete(
                `${import.meta.env.VITE_API_URL}/workorder/delete-workorder/${workOrderNumber}`
            );

            setWorkOrders(prev =>
                prev.filter(wo => wo.workOrderNumber !== workOrderNumber)
            );
            setSelectedWorkOrder(null);
            toast.success("Work order deleted successfully!");
        } catch (error) {
            console.error("Error deleting work order:", error);
            toast.error(error.response?.data?.message || "Error deleting work order");
        }
    };

    const handleCancelWorkOrder = async (workOrderNumber, createdProducts) => {
        try {
            const response = await axios.post(
                `${import.meta.env.VITE_API_URL}/workorder/cancel-workorder/${workOrderNumber}`,
                { createdProducts }
            );

            const result = response.data;

            if (result.data?.workOrderUpdated) {
                await fetchWorkOrderData();
                if (selectedWorkOrder?.workOrderNumber === workOrderNumber) {
                    const updatedWO = await axios.get(
                        `${import.meta.env.VITE_API_URL}/workorder/get-workorder/${workOrderNumber}`
                    );
                    setSelectedWorkOrder(updatedWO.data.data);
                }
                toast.success(`Work Order partially cancelled. ${result.data.productsCreated} products saved, ${result.data.productsRestored} products restored.`);
            } else {
                setWorkOrders(prev =>
                    prev.filter(wo => wo.workOrderNumber !== workOrderNumber)
                );
                setSelectedWorkOrder(null);
                toast.success(`Work Order fully cancelled. ${result.data.productsCreated} products saved, ${result.data.productsRestored} products restored.`);
            }
        } catch (error) {
            console.error("Error cancelling work order:", error);
            toast.error(error.response?.data?.message || "Failed to cancel work order");
            throw error;
        }
    };

    const handleExportExcel = () => {
        const dataToExport = filteredWorkOrders.length > 0 ? filteredWorkOrders : workOrders;

        if (dataToExport.length === 0) {
            toast.warn("No work orders to export");
            return;
        }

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

        const data = dataToExport.map((order) => {
            const itemsString = order.items?.map(item =>
                `${item.name || 'N/A'} (Qty: ${item.quantity || 0} ${item.units || ''})`
            ).join('; ') || 'No items';

            const totals = calculateTotals(
                order.items || [],
                order.receiver?.gstin || "",
                order.taxSlab || 18
            );

            return {
                'Work Order No': order.workOrderNumber || 'N/A',
                'Work Order Date': order.workOrderDate || 'N/A',
                'PO Number': order.poNumber || 'N/A',
                'PO Date': order.poDate || 'N/A',
                'Company Name': order.receiver?.companyName || 'N/A',
                'Receiver Name': order.receiver?.name || 'N/A',
                'Receiver GSTIN': order.receiver?.gstin || 'N/A',
                'Receiver Address': order.receiver?.address || 'N/A',
                'Receiver City': order.receiver?.city || 'N/A',
                'Receiver Contact': order.receiver?.contact || 'N/A',
                'Receiver Email': order.receiver?.email || 'N/A',
                'Consignee Name': order.consignee?.name || 'N/A',
                'Consignee GSTIN': order.consignee?.gstin || 'N/A',
                'Consignee Address': order.consignee?.address || 'N/A',
                'Tax Slab': `${order.taxSlab || 18}%`,
                'Subtotal': `₹${totals.subtotal.toFixed(2)}`,
                'CGST': order.receiver?.gstin?.startsWith('24') ? `₹${totals.cgst.toFixed(2)}` : 'N/A',
                'SGST': order.receiver?.gstin?.startsWith('24') ? `₹${totals.sgst.toFixed(2)}` : 'N/A',
                'IGST': !order.receiver?.gstin?.startsWith('24') ? `₹${totals.igst.toFixed(2)}` : 'N/A',
                'Total': `₹${totals.total.toFixed(2)}`,
                'Items Count': order.items?.length || 0,
                'Items Details': itemsString,
                'GST Type': order.receiver?.gstin?.startsWith('24') ? 'Intra-State' : 'Inter-State',
                'Status': 'Active'
            };
        });

        const worksheet = XLSX.utils.json_to_sheet(data);
        const workbook = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(workbook, worksheet, "Work Orders");
        const fileName = debouncedSearch ? "filtered_work_orders.xlsx" : "all_work_orders.xlsx";
        XLSX.writeFile(workbook, fileName);
        toast.success(`Exported ${dataToExport.length} work orders with detailed information`);
    };

    const handleExportPDF = () => {
        if (!selectedWorkOrder) return toast.warn("Select a work order to export");

        const element = document.getElementById("workorder-pdf");

        // Import dynamically or use the imported html2pdf directly
        import('html2pdf.js').then(html2pdfModule => {
            const html2pdf = html2pdfModule.default;

            html2pdf()
                .from(element)
                .set({
                    margin: [35, 10, 10, 10],
                    filename: `${selectedWorkOrder.workOrderNumber}.pdf`,
                    image: { type: "jpeg", quality: 0.98 },
                    html2canvas: {
                        scale: 2,
                        useCORS: true,
                        logging: false
                    },
                    jsPDF: { unit: "mm", format: "a4", orientation: "portrait" }
                })
                .save();
        }).catch(error => {
            console.error("Error loading html2pdf:", error);
            toast.error("Failed to generate PDF");
        });
    };

    const handleCustomerCreated = (newCustomer) => {
        setCustomers(prev => [newCustomer, ...prev]);
    };

    return (
        <Navbar>
            <ToastContainer position="top-center" autoClose={3000} />
            <div className="workorder-container">
                <div className="page-header">
                    <h2>Work Orders</h2>
                    <div className="right-section">
                        <div className="search-container">
                            <FaSearch className="search-icon" />
                            <input
                                type="text"
                                placeholder="Search Work Orders..."
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                            />
                        </div>
                        <div className="action-buttons-group">
                            <button className="export-all-btn" onClick={handleExportExcel}>
                                <FaFileExcel /> Export All
                            </button>
                            <button className="add-btn" onClick={() => setShowForm(!showForm)}>
                                <FaPlus /> {showForm ? "Close Form" : "Create Work Order"}
                            </button>
                        </div>
                    </div>
                </div>

                {isLoading && <div className="loading">Loading data...</div>}

                {showForm && (
                    <WorkOrderForm
                        customers={customers}
                        purchaseOrders={purchaseOrders}
                        bomProducts={bomProducts}
                        onCustomerCreated={handleCustomerCreated}
                        onWorkOrderCreated={(newWorkOrder) => {
                            setWorkOrders(prev => [newWorkOrder, ...prev]);
                            setShowForm(false);
                        }}
                        checkInventory={checkInventory}
                    />
                )}

                <div className="data-table">
                    <table>
                        <thead>
                            <tr>
                                <th>Work Order No</th>
                                <th>Date</th>
                                <th>Company</th>
                                <th>Receiver</th>
                                <th>Total</th>
                            </tr>
                        </thead>
                        <tbody>
                            {showLoader ? (
                                <tr>
                                    <td colSpan="5" style={{ textAlign: 'center', padding: '40px' }}>
                                        <div className="table-loader"></div>
                                    </td>
                                </tr>
                            ) : (
                                paginatedWorkOrders.map((order) => (
                                    <tr
                                        key={order.workOrderNumber}
                                        onClick={() => setSelectedWorkOrder(order)}
                                        className={selectedWorkOrder?.workOrderNumber === order.workOrderNumber ? "selected" : ""}
                                    >
                                        <td>{order.workOrderNumber}</td>
                                        <td>{order.workOrderDate}</td>
                                        <td>{order.receiver?.companyName || 'N/A'}</td>
                                        <td>{order.receiver?.name || 'N/A'}</td>
                                        <td>₹{order.total?.toFixed(2)}</td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                    {hasMoreWorkOrders && (
                        <div className="load-more-container">
                            <button className="load-more-btn" onClick={loadMoreWorkOrders}>
                                Load More
                            </button>
                        </div>
                    )}
                </div>

                <div style={{ display: "none" }}>
                    {selectedWorkOrder && <WorkOrderPrint workOrder={selectedWorkOrder} />}
                </div>

                {selectedWorkOrder && (
                    <WorkOrderModal
                        workOrder={selectedWorkOrder}
                        customers={customers}
                        bomProducts={bomProducts}
                        onClose={() => setSelectedWorkOrder(null)}
                        onExport={handleExportPDF}
                        onUpdate={handleUpdateWorkOrder}
                        onDelete={handleDeleteWorkOrder}
                        onCancel={handleCancelWorkOrder}
                        checkInventory={checkInventory}
                        checkProducedStockAvailability={checkProducedStockAvailability}
                    />
                )}

                <AddCustomerModal
                    isOpen={showAddCustomerModal}
                    onClose={() => setShowAddCustomerModal(false)}
                    onCustomerCreated={handleCustomerCreated}
                />

                <CancelWorkOrderModal
                    isOpen={false}
                    onClose={() => { }}
                    workOrder={null}
                    onConfirm={() => { }}
                />
            </div>
        </Navbar>
    );
};

export default WorkOrder;