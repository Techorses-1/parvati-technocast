import React, { useState, useEffect, useMemo, useRef } from "react";
import axios from "axios";
import { toast, ToastContainer } from "react-toastify";
import Navbar from "../../Components/Sidebar/Navbar";
import {
  FaCubes,
  FaHashtag,
  FaBalanceScale,
  FaStickyNote,
  FaIdCard,
  FaPlus,
  FaFileExport,
  FaFileExcel,
  FaPercent,
  FaSearch,
  FaEdit,
  FaSave,
  FaTrash,
  FaTrashAlt,
  FaSave as FaSaveAll,
  FaSpinner,
  FaDownload,
  FaLayerGroup,
  FaCloudUploadAlt,
  FaFileUpload,
  FaTimes,
  FaCheckCircle,
  FaExclamationCircle,
  FaInfoCircle
} from "react-icons/fa";
import html2pdf from "html2pdf.js";
import * as XLSX from "xlsx";
import "../Form/Form.scss";
import "./Items.scss";
import "react-toastify/dist/ReactToastify.css";
import { TAX_SLABS } from "../../Components/TaxSlab/Taxslab";

const Items = () => {
  // Tab state
  const [activeTab, setActiveTab] = useState("items");

  // Items states
  const [showForm, setShowForm] = useState(false);
  const [items, setItems] = useState([]);
  const [selectedItem, setSelectedItem] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(9);

  // Bulk Upload states
  const [showBulkUploadModal, setShowBulkUploadModal] = useState(false);
  const [uploadedFile, setUploadedFile] = useState(null);
  const [previewData, setPreviewData] = useState([]);
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadResults, setUploadResults] = useState(null);
  const fileInputRef = useRef(null);

  // Units states
  const [units, setUnits] = useState([]);
  const [selectedUnit, setSelectedUnit] = useState(null);
  const [searchTermUnit, setSearchTermUnit] = useState("");
  const [debouncedSearchUnit, setDebouncedSearchUnit] = useState("");
  const [currentPageUnit, setCurrentPageUnit] = useState(1);
  const [showUnitForm, setShowUnitForm] = useState(false);
  const [singleUnitName, setSingleUnitName] = useState("");
  const [isSavingSingleUnit, setIsSavingSingleUnit] = useState(false);


  // Batch addition states for Units
  const [batchUnits, setBatchUnits] = useState([
    {
      id: Date.now(),
      unitName: "",
      errors: {}
    }
  ]);
  const [isSavingUnits, setIsSavingUnits] = useState(false);
  const [saveProgressUnits, setSaveProgressUnits] = useState({ current: 0, total: 0 });

  // Items Batch addition states
  const [batchItems, setBatchItems] = useState([
    {
      id: Date.now(),
      itemName: "",
      minimumQty: "",
      hsnCode: "",
      unit: "",
      taxSlab: "",
      description: "",
      errors: {}
    }
  ]);
  const [isSaving, setIsSaving] = useState(false);
  const [saveProgress, setSaveProgress] = useState({ current: 0, total: 0 });

  // Helper function to capitalize first letter
  const capitalizeFirstLetter = (str) => {
    if (!str) return "";
    return str.charAt(0).toUpperCase() + str.slice(1).toLowerCase();
  };

  // Valid tax slabs for validation
  const VALID_TAX_SLABS = [0.1, 1, 5, 12, 18, 28];

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  // Debounce search for Items
  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedSearch(searchTerm.trim().toLowerCase());
      setCurrentPage(1);
    }, 300);
    return () => clearTimeout(handler);
  }, [searchTerm]);

  // Debounce search for Units
  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedSearchUnit(searchTermUnit.trim().toLowerCase());
      setCurrentPageUnit(1);
    }, 300);
    return () => clearTimeout(handler);
  }, [searchTermUnit]);

  // Fetch items
  useEffect(() => {
    fetchItems();
  }, []);

  const fetchItems = async () => {
    try {
      const res = await axios.get(`${import.meta.env.VITE_API_URL}/items/get-items`);
      const sortedData = res.data.sort((a, b) => {
        const dateA = a.createdAt ? new Date(a.createdAt)
          : (a._id?.getTimestamp ? new Date(a._id.getTimestamp()) : new Date(0));
        const dateB = b.createdAt ? new Date(b.createdAt)
          : (b._id?.getTimestamp ? new Date(b._id.getTimestamp()) : new Date(0));
        return dateB - dateA;
      });
      setItems(sortedData);
    } catch (err) {
      console.error("Error fetching items:", err);
      toast.error("Failed to load items.");
    }
  };

  // Fetch units
  useEffect(() => {
    fetchUnits();
  }, []);

  const fetchUnits = async () => {
    try {
      const response = await axios.get(`${import.meta.env.VITE_API_URL}/units/get-units`);
      setUnits(response.data);
    } catch (err) {
      console.error("Error fetching units:", err);
      toast.error("Failed to load units.");
    }
  };

  // Filter items
  const filteredItems = useMemo(() => {
    if (!debouncedSearch) return items;
    return items.filter((item) =>
      item.itemName?.toLowerCase().includes(debouncedSearch) ||
      item.hsnCode?.toLowerCase().includes(debouncedSearch) ||
      item.description?.toLowerCase().includes(debouncedSearch)
    );
  }, [debouncedSearch, items]);

  // Filter units
  const filteredUnits = useMemo(() => {
    if (!debouncedSearchUnit) return units;
    return units.filter((unit) =>
      unit.unitName?.toLowerCase().includes(debouncedSearchUnit)
    );
  }, [debouncedSearchUnit, units]);

  // Paginated items
  const paginatedItems = useMemo(() => {
    if (debouncedSearch) return filteredItems;
    const startIndex = (currentPage - 1) * itemsPerPage;
    return filteredItems.slice(0, startIndex + itemsPerPage);
  }, [filteredItems, currentPage, itemsPerPage, debouncedSearch]);

  // Paginated units
  const paginatedUnits = useMemo(() => {
    if (debouncedSearchUnit) return filteredUnits;
    const startIndex = (currentPageUnit - 1) * itemsPerPage;
    return filteredUnits.slice(0, startIndex + itemsPerPage);
  }, [filteredUnits, currentPageUnit, itemsPerPage, debouncedSearchUnit]);

  const hasMoreItems = useMemo(() => {
    return debouncedSearch ? false : currentPage * itemsPerPage < filteredItems.length;
  }, [currentPage, itemsPerPage, filteredItems.length, debouncedSearch]);

  const hasMoreUnits = useMemo(() => {
    return debouncedSearchUnit ? false : currentPageUnit * itemsPerPage < filteredUnits.length;
  }, [currentPageUnit, itemsPerPage, filteredUnits.length, debouncedSearchUnit]);

  const loadMoreItems = () => {
    setCurrentPage(prev => prev + 1);
  };

  const loadMoreUnits = () => {
    setCurrentPageUnit(prev => prev + 1);
  };

  // ==================== BULK UPLOAD FUNCTIONS ====================

  const downloadTemplate = () => {
    const templateData = [
      {
        "Item Name": "Laptop",
        "Minimum Qty": 10,
        "HSN Code": "84713000",
        "Unit": "pcs",
        "Tax Slab": 18,
        "Description": "Dell XPS 15 Laptop"
      },
      {
        "Item Name": "Mouse",
        "Minimum Qty": 50,
        "HSN Code": "84716060",
        "Unit": "pcs",
        "Tax Slab": 18,
        "Description": "Wireless Mouse"
      }
    ];

    const worksheet = XLSX.utils.json_to_sheet(templateData);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Items");
    XLSX.writeFile(workbook, "items_bulk_upload_template.xlsx");
    toast.success("Template downloaded successfully!");
  };

  const validateRow = (row, rowIndex, existingItemNames, batchItemNames) => {
    const errors = [];

    const itemName = row["Item Name"]?.toString().trim() || "";
    const minimumQtyRaw = row["Minimum Qty"];
    const hsnCode = row["HSN Code"]?.toString().trim() || "";
    const unitRaw = row["Unit"]?.toString().trim() || "";
    const taxSlabRaw = row["Tax Slab"];
    const description = row["Description"]?.toString().trim() || "";

    // Item Name validation
    if (!itemName) {
      errors.push("Item Name is required");
    } else {
      if (existingItemNames.has(itemName)) {
        errors.push(`Item "${itemName}" already exists in database`);
      }
      if (batchItemNames.has(itemName)) {
        const duplicateRow = batchItemNames.get(itemName);
        errors.push(`Duplicate item name in row ${duplicateRow + 1}`);
      } else {
        batchItemNames.set(itemName, rowIndex);
      }
    }

    // Minimum Qty validation
    const minimumQty = Number(minimumQtyRaw);
    if (!minimumQtyRaw || isNaN(minimumQty) || minimumQty <= 0) {
      errors.push("Minimum Qty must be a number greater than 0");
    }

    // HSN Code validation
    if (!hsnCode) {
      errors.push("HSN Code is required");
    }

    // Unit validation
    if (!unitRaw) {
      errors.push("Unit is required");
    } else {
      const unitLower = unitRaw.toLowerCase();
      const unitExists = units.some(u => u.unitName.toLowerCase() === unitLower);
      if (!unitExists) {
        errors.push(`Unit "${unitRaw}" not found in system`);
      }
    }

    // Tax Slab validation
    const taxSlab = Number(taxSlabRaw);
    if (!taxSlabRaw || isNaN(taxSlab)) {
      errors.push("Tax Slab is required");
    } else if (!VALID_TAX_SLABS.includes(taxSlab)) {
      errors.push(`Tax Slab must be one of: ${VALID_TAX_SLABS.join(", ")}`);
    }

    // Description validation
    if (!description) {
      errors.push("Description is required");
    }

    return {
      itemName,
      minimumQty,
      hsnCode,
      unit: unitRaw,
      taxSlab,
      description,
      errors,
      isValid: errors.length === 0
    };
  };

  const handleFileUpload = (file) => {
    if (!file) return;

    // Check file size (1 MB = 1048576 bytes)
    if (file.size > 1048576) {
      toast.error("File size exceeds 1 MB limit");
      return;
    }

    // Check file type
    const allowedTypes = [
      "application/vnd.ms-excel",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    ];
    if (!allowedTypes.includes(file.type)) {
      toast.error("Invalid file type. Only Excel files are allowed.");
      return;
    }

    setUploadedFile(file);

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = new Uint8Array(e.target.result);
        const workbook = XLSX.read(data, { type: "array" });
        const sheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[sheetName];
        const jsonData = XLSX.utils.sheet_to_json(worksheet);

        if (jsonData.length === 0) {
          toast.error("Excel file is empty");
          setUploadedFile(null);
          return;
        }

        // Get existing item names for validation
        const existingItemNames = new Set(items.map(i => i.itemName));
        const batchItemNames = new Map();

        // Validate each row
        const validatedData = jsonData.map((row, index) => {
          return validateRow(row, index, existingItemNames, batchItemNames);
        });

        setPreviewData(validatedData);
      } catch (error) {
        console.error("Error parsing Excel:", error);
        toast.error("Error parsing Excel file");
        setUploadedFile(null);
      }
    };
    reader.readAsArrayBuffer(file);
  };

  const handleFileInputChange = (e) => {
    const file = e.target.files[0];
    handleFileUpload(file);
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files[0];
    handleFileUpload(file);
  };

  const handleBrowseClick = () => {
    fileInputRef.current?.click();
  };

  const handleBulkUpload = async () => {
    if (!uploadedFile || previewData.length === 0) {
      toast.error("Please select a file first");
      return;
    }

    const validItems = previewData.filter(item => item.isValid);
    if (validItems.length === 0) {
      toast.error("No valid items to upload");
      return;
    }

    setIsUploading(true);

    const formData = new FormData();
    formData.append("file", uploadedFile);

    try {
      const response = await axios.post(
        `${import.meta.env.VITE_API_URL}/items/bulk-upload`,
        formData,
        {
          headers: {
            "Content-Type": "multipart/form-data",
          },
        }
      );

      setUploadResults(response.data);

      if (response.data.successCount > 0) {
        toast.success(`✅ ${response.data.successCount} items uploaded successfully!`);
        // Refresh items list
        await fetchItems();
      }

      if (response.data.failedCount > 0) {
        toast.warning(`❌ ${response.data.failedCount} items failed validation.`);
      }
    } catch (error) {
      console.error("Error uploading file:", error);
      toast.error(error.response?.data?.message || "Error uploading file");
    } finally {
      setIsUploading(false);
    }
  };

  const downloadBulkErrorReport = () => {
    if (!uploadResults || !uploadResults.errors || uploadResults.errors.length === 0) {
      toast.warning("No errors to download");
      return;
    }

    const errorData = uploadResults.errors.map(err => ({
      "Row": err.row,
      "Item Name": err.itemName,
      "Error Message": err.errorMessage
    }));

    const worksheet = XLSX.utils.json_to_sheet(errorData);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Errors");
    XLSX.writeFile(workbook, `bulk_upload_errors_${new Date().toISOString().slice(0, 19)}.xlsx`);
    toast.success("Error report downloaded!");
  };

  const resetBulkUpload = () => {
    setUploadedFile(null);
    setPreviewData([]);
    setUploadResults(null);
  };

  const closeBulkUploadModal = () => {
    setShowBulkUploadModal(false);
    resetBulkUpload();
  };

  // ==================== ITEMS FUNCTIONS ====================

  const validateBatchItem = (item) => {
    const errors = {};
    if (!item.itemName) errors.itemName = "Item Name is required";
    if (!item.minimumQty || item.minimumQty <= 0) errors.minimumQty = "Min Qty must be > 0";
    if (!item.hsnCode) errors.hsnCode = "HSN Code is required";
    if (!item.unit) errors.unit = "Unit is required";
    if (!item.taxSlab) errors.taxSlab = "Tax Slab is required";
    if (!item.description) errors.description = "Description is required";
    return errors;
  };

  const addBatchRow = () => {
    setBatchItems([
      ...batchItems,
      {
        id: Date.now(),
        itemName: "",
        minimumQty: "",
        hsnCode: "",
        unit: "",
        taxSlab: "",
        description: "",
        errors: {}
      }
    ]);
  };

  const removeBatchRow = (id) => {
    if (batchItems.length === 1) {
      toast.warning("At least one item row is required");
      return;
    }
    setBatchItems(batchItems.filter(item => item.id !== id));
  };

  const updateBatchItem = (id, field, value) => {
    setBatchItems(prev =>
      prev.map(item => {
        if (item.id === id) {
          const updatedItem = { ...item, [field]: value };
          const errors = validateBatchItem(updatedItem);
          return { ...updatedItem, errors };
        }
        return item;
      })
    );
  };

  const downloadErrorReport = (errorsList, type = "item") => {
    const errorData = errorsList.map(err => ({
      "Row Number": err.row,
      [`${type === "item" ? "Item" : "Unit"} Name`]: err.unitName || err.itemName || err.name || "N/A",
      "Error Message": err.error
    }));

    const worksheet = XLSX.utils.json_to_sheet(errorData);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Errors");
    XLSX.writeFile(workbook, `${type}_errors_${new Date().toISOString().slice(0, 19)}.xlsx`);
  };

  const saveAllBatchItems = async () => {
    let hasErrors = false;
    const updatedBatch = batchItems.map(item => {
      const errors = validateBatchItem(item);
      if (Object.keys(errors).length > 0) hasErrors = true;
      return { ...item, errors };
    });

    if (hasErrors) {
      setBatchItems(updatedBatch);
      toast.error("Please fix all validation errors before saving");
      return;
    }

    setIsSaving(true);
    const results = [];
    const errorsList = [];

    for (let i = 0; i < batchItems.length; i++) {
      const item = batchItems[i];
      setSaveProgress({ current: i + 1, total: batchItems.length });

      try {
        const payload = {
          itemName: item.itemName,
          minimumQty: Number(item.minimumQty),
          hsnCode: item.hsnCode,
          unit: item.unit,
          taxSlab: Number(item.taxSlab),
          description: item.description
        };

        const response = await axios.post(
          `${import.meta.env.VITE_API_URL}/items/create-item`,
          payload
        );

        results.push({ success: true, data: response.data, itemName: item.itemName });
        setItems(prev => [response.data, ...prev]);
      } catch (error) {
        const errorMsg = error.response?.data?.message || error.message || "Unknown error";
        results.push({ success: false, error: errorMsg, itemName: item.itemName });
        errorsList.push({
          row: i + 1,
          itemName: item.itemName,
          error: errorMsg
        });
      }
    }

    setIsSaving(false);
    setSaveProgress({ current: 0, total: 0 });

    const successCount = results.filter(r => r.success).length;
    const failCount = results.filter(r => !r.success).length;

    if (successCount > 0 && failCount === 0) {
      toast.success(`✅ All ${successCount} items saved successfully!`);
      setBatchItems([{
        id: Date.now(),
        itemName: "",
        minimumQty: "",
        hsnCode: "",
        unit: "",
        taxSlab: "",
        description: "",
        errors: {}
      }]);
      setShowForm(false);
    } else if (successCount > 0 && failCount > 0) {
      toast.warning(
        `✅ ${successCount} items saved, ❌ ${failCount} items failed. Download error report.`,
        { autoClose: 8000 }
      );
      toast.info(
        <div>
          <button
            onClick={() => downloadErrorReport(errorsList, "item")}
            style={{
              background: "#dc3545",
              color: "white",
              border: "none",
              padding: "8px 16px",
              borderRadius: "4px",
              cursor: "pointer",
              marginTop: "8px"
            }}
          >
            <FaDownload /> Download Error Report
          </button>
        </div>,
        { autoClose: false, closeButton: true }
      );
    } else {
      toast.error(`❌ All ${failCount} items failed to save. Download error report.`);
      downloadErrorReport(errorsList, "item");
    }
  };

  const selectItem = (itemId) => {
    setSelectedItem(prev => prev === itemId ? null : itemId);
  };

  const exportSelectedAsPDF = () => {
    if (!selectedItem) {
      toast.warning("Please select an item to export");
      return;
    }

    const item = items.find(i => i.itemId === selectedItem);

    const content = `
    <div style="font-family: 'Arial', sans-serif; padding: 30px; background: #fff;">
      <h1 style="color: #3f3f91; text-align: center; margin-bottom: 20px; font-size: 24px;">
        Item Details
      </h1>
      <div style="border: 1px solid #ddd; border-radius: 8px; padding: 20px;">
        <h2 style="color: #3f3f91; margin-bottom: 15px; font-size: 20px;">
         <strong>Item Name:</strong> ${item.itemName}
        </h2>
        <hr style="border: none; border-top: 1px solid #eee; margin-bottom: 15px;" />
        <p style="margin: 10px 0; font-size: 14px;">
          <strong>Minimum Quantity:</strong> ${item.minimumQty}
        </p>
        <p style="margin: 10px 0; font-size: 14px;">
          <strong>HSN Code:</strong> ${item.hsnCode || 'N/A'}
        </p>
        <p style="margin: 10px 0; font-size: 14px;">
          <strong>Unit:</strong> ${item.unit || 'N/A'}
        </p>
        <p style="margin: 10px 0; font-size: 14px;">
          <strong>Tax Slab:</strong> ${item.taxSlab}%
        </p>
        <p style="margin: 10px 0; font-size: 14px;">
          <strong>Description:</strong> ${item.description || 'N/A'}
        </p>
      </div>
    </div>
  `;

    const opt = {
      margin: 10,
      filename: `${item.itemName}_details.pdf`,
      image: { type: 'jpeg', quality: 1 },
      html2canvas: { scale: 3 },
      jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }
    };

    html2pdf().from(content).set(opt).save();
  };

  const exportAllAsExcel = () => {
    const dataToExport = filteredItems.length > 0 ? filteredItems : items;
    if (dataToExport.length === 0) {
      toast.warning("No items to export");
      return;
    }

    const data = dataToExport.map(item => ({
      "Item Name": item.itemName,
      "Minimum Qty": item.minimumQty,
      "HSN Code": item.hsnCode,
      "Unit": item.unit,
      "Tax Slab": `${item.taxSlab}%`,
      "Description": item.description
    }));

    const worksheet = XLSX.utils.json_to_sheet(data);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Items");
    const fileName = debouncedSearch ? "filtered_items.xlsx" : "all_items.xlsx";
    XLSX.writeFile(workbook, fileName);
  };

  const handleUpdateItem = async (updatedItem) => {
    try {
      const { itemId, _id, createdAt, updatedAt, ...itemData } = updatedItem;
      const response = await axios.put(
        `${import.meta.env.VITE_API_URL}/items/update-item/${updatedItem.itemId}`,
        itemData
      );
      setItems(prev =>
        prev.map(item =>
          item.itemId === updatedItem.itemId ? response.data : item
        )
      );
      toast.success("Item updated successfully!");
    } catch (error) {
      console.error("Error updating item:", error);
      toast.error(error.response?.data?.message || "Error updating item");
    }
  };

  const handleDeleteItem = async (itemId) => {
    try {
      await axios.delete(
        `${import.meta.env.VITE_API_URL}/items/delete-item/${itemId}`
      );
      setItems(prev =>
        prev.filter(item => item.itemId !== itemId)
      );
      setSelectedItem(null);
      toast.success("Item deleted successfully!");
    } catch (error) {
      console.error("Error deleting item:", error);
      toast.error(error.response?.data?.message || "Error deleting item");
    }
  };

  // ==================== UNITS FUNCTIONS ====================

  const validateBatchUnit = (unit) => {
    const errors = {};
    if (!unit.unitName) errors.unitName = "Unit Name is required";
    return errors;
  };

  const addBatchUnitRow = () => {
    setBatchUnits([
      ...batchUnits,
      {
        id: Date.now(),
        unitName: "",
        errors: {}
      }
    ]);
  };

  const removeBatchUnitRow = (id) => {
    if (batchUnits.length === 1) {
      toast.warning("At least one unit row is required");
      return;
    }
    setBatchUnits(batchUnits.filter(unit => unit.id !== id));
  };

  const updateBatchUnit = (id, field, value) => {
    setBatchUnits(prev =>
      prev.map(unit => {
        if (unit.id === id) {
          const updatedUnit = { ...unit, [field]: value };
          const errors = validateBatchUnit(updatedUnit);
          return { ...updatedUnit, errors };
        }
        return unit;
      })
    );
  };

  const saveSingleUnit = async () => {
    if (!singleUnitName.trim()) {
      toast.error("Please enter a unit name");
      return;
    }

    setIsSavingSingleUnit(true);
    try {
      const response = await axios.post(
        `${import.meta.env.VITE_API_URL}/units/create-unit`,
        { unitName: singleUnitName }
      );
      setUnits(prev => [response.data, ...prev]);
      toast.success("Unit saved successfully!");
      setSingleUnitName("");
      setShowUnitForm(false);
    } catch (error) {
      if (error.response?.data?.field === "unitName") {
        toast.error("Unit with this name already exists");
      } else {
        console.error("Error saving unit:", error);
        toast.error(error.response?.data?.message || "Failed to save unit");
      }
    } finally {
      setIsSavingSingleUnit(false);
    }
  };

  const saveAllBatchUnits = async () => {
    let hasErrors = false;
    const updatedBatch = batchUnits.map(unit => {
      const errors = validateBatchUnit(unit);
      if (Object.keys(errors).length > 0) hasErrors = true;
      return { ...unit, errors };
    });

    if (hasErrors) {
      setBatchUnits(updatedBatch);
      toast.error("Please fix all validation errors before saving");
      return;
    }

    setIsSavingUnits(true);
    const errorsList = [];

    const unitsToSave = batchUnits.map(unit => ({
      unitName: unit.unitName
    }));

    try {
      const response = await axios.post(
        `${import.meta.env.VITE_API_URL}/units/create-units-batch`,
        { units: unitsToSave }
      );

      if (response.data.failed && response.data.failed.length > 0) {
        errorsList.push(...response.data.failed);
      }

      await fetchUnits();

      const successCount = response.data.totalSuccess || 0;
      const failCount = response.data.totalFailed || 0;

      if (successCount > 0 && failCount === 0) {
        toast.success(`✅ All ${successCount} units saved successfully!`);
        setBatchUnits([{
          id: Date.now(),
          unitName: "",
          errors: {}
        }]);
        setShowUnitForm(false);
      } else if (successCount > 0 && failCount > 0) {
        toast.warning(
          `✅ ${successCount} units saved, ❌ ${failCount} units failed. Download error report.`,
          { autoClose: 8000 }
        );
        toast.info(
          <div>
            <button
              onClick={() => downloadErrorReport(errorsList, "unit")}
              style={{
                background: "#dc3545",
                color: "white",
                border: "none",
                padding: "8px 16px",
                borderRadius: "4px",
                cursor: "pointer",
                marginTop: "8px"
              }}
            >
              <FaDownload /> Download Error Report
            </button>
          </div>,
          { autoClose: false, closeButton: true }
        );
      } else {
        toast.error(`❌ All ${failCount} units failed to save. Download error report.`);
        downloadErrorReport(errorsList, "unit");
      }

    } catch (error) {
      console.error("Error saving units batch:", error);
      toast.error("Failed to save units batch");
    }

    setIsSavingUnits(false);
    setSaveProgressUnits({ current: 0, total: 0 });
  };

  const selectUnit = (unitId) => {
    setSelectedUnit(prev => prev === unitId ? null : unitId);
  };

  const exportUnitAsPDF = (unit) => {
    const content = `
    <div style="font-family: 'Arial', sans-serif; padding: 30px; background: #fff;">
      <h1 style="color: #3f3f91; text-align: center; margin-bottom: 20px; font-size: 24px;">
        Unit Details
      </h1>
      <div style="border: 1px solid #ddd; border-radius: 8px; padding: 20px;">
        <h2 style="color: #3f3f91; margin-bottom: 15px; font-size: 20px;">
         <strong>Unit Name:</strong> ${capitalizeFirstLetter(unit.unitName)}
        </h2>
        <hr style="border: none; border-top: 1px solid #eee; margin-bottom: 15px;" />
        <p style="margin: 10px 0; font-size: 14px;">
          <strong>Created At:</strong> ${new Date(unit.createdAt).toLocaleDateString()}
        </p>
      </div>
    </div>
  `;

    const opt = {
      margin: 10,
      filename: `${unit.unitName}_details.pdf`,
      image: { type: 'jpeg', quality: 1 },
      html2canvas: { scale: 3 },
      jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }
    };

    html2pdf().from(content).set(opt).save();
  };

  const exportAllUnitsAsExcel = () => {
    const dataToExport = filteredUnits.length > 0 ? filteredUnits : units;
    if (dataToExport.length === 0) {
      toast.warning("No units to export");
      return;
    }

    const data = dataToExport.map(unit => ({
      "Unit Name": capitalizeFirstLetter(unit.unitName),
      "Created At": new Date(unit.createdAt).toLocaleDateString()
    }));

    const worksheet = XLSX.utils.json_to_sheet(data);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Units");
    const fileName = debouncedSearchUnit ? "filtered_units.xlsx" : "all_units.xlsx";
    XLSX.writeFile(workbook, fileName);
  };

  const handleUpdateUnit = async (updatedUnit) => {
    try {
      const response = await axios.put(
        `${import.meta.env.VITE_API_URL}/units/update-unit/${updatedUnit.unitId}`,
        { unitName: updatedUnit.unitName }
      );
      setUnits(prev =>
        prev.map(unit =>
          unit.unitId === updatedUnit.unitId ? response.data : unit
        )
      );
      toast.success("Unit updated successfully!");
    } catch (error) {
      console.error("Error updating unit:", error);
      toast.error(error.response?.data?.message || "Error updating unit");
    }
  };

  const handleDeleteUnit = async (unitId) => {
    try {
      await axios.delete(
        `${import.meta.env.VITE_API_URL}/units/delete-unit/${unitId}`
      );
      setUnits(prev =>
        prev.filter(unit => unit.unitId !== unitId)
      );
      setSelectedUnit(null);
      toast.success("Unit deleted successfully!");
    } catch (error) {
      console.error("Error deleting unit:", error);
      toast.error(error.response?.data?.message || "Error deleting unit");
    }
  };

  // ==================== MODAL COMPONENTS ====================

  const ItemModal = ({ item, onClose, onExport, onUpdate, onDelete }) => {
    const [isEditing, setIsEditing] = useState(false);
    const [editedItem, setEditedItem] = useState({});
    const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
    const [unitsList, setUnitsList] = useState([]);
    const [isUpdating, setIsUpdating] = useState(false);


    useEffect(() => {
      document.body.style.overflow = 'hidden';
      return () => {
        document.body.style.overflow = 'auto';
      };
    }, []);

    useEffect(() => {
      if (item) {
        setEditedItem({ ...item });
      }
      axios.get(`${import.meta.env.VITE_API_URL}/units/get-units`)
        .then(res => setUnitsList(res.data))
        .catch(err => console.error("Error fetching units:", err));
    }, [item]);

    const handleInputChange = (e) => {
      const { name, value } = e.target;
      setEditedItem(prev => ({ ...prev, [name]: value }));
    };

    const handleSave = async () => {
      if (!editedItem.minimumQty || editedItem.minimumQty <= 0) {
        toast.error("Minimum Quantity must be greater than 0");
        return;
      }
      if (!editedItem.itemName || !editedItem.hsnCode || !editedItem.unit ||
        !editedItem.taxSlab || !editedItem.description) {
        toast.error("All fields are required");
        return;
      }

      // 👇 ADD THIS - Prevent multiple clicks
      if (isUpdating) return;
      setIsUpdating(true);

      try {
        await onUpdate(editedItem);
        setIsEditing(false);
      } catch (error) {
        console.error("Error updating item:", error);
      } finally {
        // 👇 ADD THIS
        setIsUpdating(false);
      }
    };

    if (!item) return null;

    return (
      <div className="modal-overlay" onClick={onClose}>
        <div className="modal-content" onClick={e => e.stopPropagation()}>
          <div className="modal-header">
            <div className="modal-title">
              {isEditing ? "Edit Item" : `Item Details: ${item.itemName}`}
            </div>
            <button className="modal-close" onClick={onClose}>
              &times;
            </button>
          </div>
          <div className="modal-body">
            <div className="wo-details-grid">
              <div className="detail-row">
                <span className="detail-label">Item Name:</span>
                {isEditing ? (
                  <input
                    type="text"
                    name="itemName"
                    value={editedItem.itemName || ''}
                    onChange={handleInputChange}
                    className="edit-input"
                  />
                ) : (
                  <span className="detail-value">{item.itemName}</span>
                )}
              </div>
              <div className="detail-row">
                <span className="detail-label">Minimum Quantity:</span>
                {isEditing ? (
                  <input
                    type="number"
                    name="minimumQty"
                    value={editedItem.minimumQty || ''}
                    onChange={handleInputChange}
                    className="edit-input"
                    min="1"
                  />
                ) : (
                  <span className="detail-value">{item.minimumQty}</span>
                )}
              </div>
              <div className="detail-row">
                <span className="detail-label">HSN Code:</span>
                {isEditing ? (
                  <input
                    type="text"
                    name="hsnCode"
                    value={editedItem.hsnCode || ''}
                    onChange={handleInputChange}
                    className="edit-input"
                  />
                ) : (
                  <span className="detail-value">{item.hsnCode || 'N/A'}</span>
                )}
              </div>
              <div className="detail-row">
                <span className="detail-label">Unit:</span>
                {isEditing ? (
                  <select
                    name="unit"
                    value={editedItem.unit || ''}
                    onChange={handleInputChange}
                    className="edit-input"
                  >
                    <option value="">Select Unit</option>
                    {unitsList.map((unit) => (
                      <option key={unit.unitId} value={unit.unitName}>
                        {capitalizeFirstLetter(unit.unitName)}
                      </option>
                    ))}
                  </select>
                ) : (
                  <span className="detail-value">{capitalizeFirstLetter(item.unit) || 'N/A'}</span>
                )}
              </div>
              <div className="detail-row">
                <span className="detail-label">Tax Slab:</span>
                {isEditing ? (
                  <select
                    name="taxSlab"
                    value={editedItem.taxSlab || ''}
                    onChange={handleInputChange}
                    className="edit-input"
                  >
                    <option value="">Select Tax Slab</option>
                    {TAX_SLABS.map((slab, index) => (
                      <option key={index} value={slab.value}>
                        {slab.label}
                      </option>
                    ))}
                  </select>
                ) : (
                  <span className="detail-value">{item.taxSlab}%</span>
                )}
              </div>
              <div className="detail-row">
                <span className="detail-label">Description:</span>
                {isEditing ? (
                  <textarea
                    name="description"
                    value={editedItem.description || ''}
                    onChange={handleInputChange}
                    className="edit-textarea"
                    rows="3"
                  />
                ) : (
                  <span className="detail-value">{item.description || 'N/A'}</span>
                )}
              </div>
              <div className="detail-row">
                <span className="detail-label">Created At:</span>
                <span className="detail-value">
                  {new Date(item.createdAt || item._id?.getTimestamp()).toLocaleDateString()}
                </span>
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
              <p>Are you sure you want to delete {item.itemName}? This action cannot be undone.</p>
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
                    onDelete(item.itemId);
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

  const UnitModal = ({ unit, onClose, onExport, onUpdate, onDelete }) => {
    const [isEditing, setIsEditing] = useState(false);
    const [editedUnit, setEditedUnit] = useState({});
    const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

    const [isUpdating, setIsUpdating] = useState(false);



    useEffect(() => {
      document.body.style.overflow = 'hidden';
      return () => {
        document.body.style.overflow = 'auto';
      };
    }, []);

    useEffect(() => {
      if (unit) {
        setEditedUnit({ ...unit });
      }
    }, [unit]);

    const handleInputChange = (e) => {
      const { name, value } = e.target;
      setEditedUnit(prev => ({ ...prev, [name]: value }));
    };

    const handleSave = async () => {
      if (!editedUnit.unitName) {
        toast.error("Unit Name is required");
        return;
      }

      // 👇 ADD THIS - Prevent multiple clicks
      if (isUpdating) return;
      setIsUpdating(true);

      try {
        await onUpdate(editedUnit);
        setIsEditing(false);
      } catch (error) {
        console.error("Error updating unit:", error);
      } finally {
        // 👇 ADD THIS
        setIsUpdating(false);
      }
    };

    if (!unit) return null;

    return (
      <div className="modal-overlay" onClick={onClose}>
        <div className="modal-content" onClick={e => e.stopPropagation()}>
          <div className="modal-header">
            <div className="modal-title">
              {isEditing ? "Edit Unit" : `Unit Details: ${capitalizeFirstLetter(unit.unitName)}`}
            </div>
            <button className="modal-close" onClick={onClose}>
              &times;
            </button>
          </div>
          <div className="modal-body">
            <div className="wo-details-grid">
              <div className="detail-row">
                <span className="detail-label">Unit Name:</span>
                {isEditing ? (
                  <input
                    type="text"
                    name="unitName"
                    value={editedUnit.unitName || ''}
                    onChange={handleInputChange}
                    className="edit-input"
                  />
                ) : (
                  <span className="detail-value">{capitalizeFirstLetter(unit.unitName)}</span>
                )}
              </div>
              <div className="detail-row">
                <span className="detail-label">Created At:</span>
                <span className="detail-value">
                  {new Date(unit.createdAt).toLocaleDateString()}
                </span>
              </div>
            </div>
          </div>
          <div className="modal-footer">
            <button className="export-btn" onClick={() => onExport(unit)}>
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
              <p>Are you sure you want to delete {capitalizeFirstLetter(unit.unitName)}? This action cannot be undone.</p>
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
                    onDelete(unit.unitId);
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

  // Bulk Upload Modal Component
  const BulkUploadModal = () => {
    const validCount = previewData.filter(item => item.isValid).length;
    const invalidCount = previewData.length - validCount;

    return (
      <div className="modal-overlay" onClick={closeBulkUploadModal}>
        <div className="bulk-upload-modal" onClick={e => e.stopPropagation()}>
          <div className="modal-header">
            <div className="modal-title">
              <FaCloudUploadAlt /> Bulk Upload Items
            </div>
            <button className="modal-close" onClick={closeBulkUploadModal}>
              &times;
            </button>
          </div>

          <div className="modal-body">
            {!uploadResults ? (
              <>
                {/* Info Section */}
                <div className="bulk-upload-info">
                  <div className="info-card">
                    <FaInfoCircle className="info-icon" />
                    <div className="info-content">
                      <h4>Instructions</h4>
                      <ul>
                        <li>Download the template and fill in your item data</li>
                        <li>All fields are required (Item Name, Min Qty, HSN Code, Unit, Tax Slab, Description)</li>
                        <li>Tax Slab must be one of: 0.1, 1, 5, 12, 18, 28</li>
                        <li>Unit must exist in the system</li>
                        <li>Maximum file size: 1 MB</li>
                      </ul>
                    </div>
                  </div>

                  <button className="download-template-btn" onClick={downloadTemplate}>
                    <FaDownload /> Download Template
                  </button>
                </div>

                {/* Upload Area */}
                {!uploadedFile ? (
                  <div
                    className={`upload-area ${isDragging ? 'dragging' : ''}`}
                    onDragOver={handleDragOver}
                    onDragLeave={handleDragLeave}
                    onDrop={handleDrop}
                    onClick={handleBrowseClick}
                  >
                    <input
                      type="file"
                      ref={fileInputRef}
                      onChange={handleFileInputChange}
                      accept=".xlsx,.xls"
                      style={{ display: 'none' }}
                    />
                    <FaFileUpload className="upload-icon" />
                    <h3>Drag & Drop your Excel file here</h3>
                    <p>or <span className="browse-link">browse</span> to choose a file</p>
                    <p className="file-limit">Maximum file size: 1 MB</p>
                  </div>
                ) : (
                  <>
                    {/* File Info */}
                    <div className="file-info">
                      <div className="file-details">
                        <FaFileExcel className="file-icon" />
                        <span className="file-name">{uploadedFile.name}</span>
                        <span className="file-size">({(uploadedFile.size / 1024).toFixed(2)} KB)</span>
                      </div>
                      <button className="change-file-btn" onClick={resetBulkUpload}>
                        Change File
                      </button>
                    </div>

                    {/* Validation Summary */}
                    <div className="validation-summary">
                      <div className="summary-item valid">
                        <FaCheckCircle /> {validCount} Valid Items
                      </div>
                      <div className="summary-item invalid">
                        <FaExclamationCircle /> {invalidCount} Invalid Items
                      </div>
                    </div>

                    {/* Preview Table */}
                    {previewData.length > 0 && (
                      <div className="preview-table-container">
                        <h4>Preview Data</h4>
                        <div className="preview-table-wrapper">
                          <table className="preview-table">
                            <thead>
                              <tr>
                                <th>#</th>
                                <th>Item Name</th>
                                <th>Min Qty</th>
                                <th>HSN Code</th>
                                <th>Unit</th>
                                <th>Tax Slab</th>
                                <th>Description</th>
                                <th>Status</th>
                              </tr>
                            </thead>
                            <tbody>
                              {previewData.slice(0, 10).map((item, index) => (
                                <tr key={index} className={item.isValid ? 'valid-row' : 'invalid-row'}>
                                  <td>{index + 2}</td>
                                  <td>
                                    {item.itemName}
                                    {item.errors.some(e => e.includes("Item Name") || e.includes("duplicate") || e.includes("exists")) && (
                                      <span className="error-indicator" title={item.errors.filter(e => e.includes("Item Name") || e.includes("duplicate") || e.includes("exists")).join(", ")}>⚠️</span>
                                    )}
                                  </td>
                                  <td>
                                    {item.minimumQty}
                                    {item.errors.some(e => e.includes("Minimum Qty")) && (
                                      <span className="error-indicator" title={item.errors.filter(e => e.includes("Minimum Qty")).join(", ")}>⚠️</span>
                                    )}
                                  </td>
                                  <td>
                                    {item.hsnCode}
                                    {item.errors.some(e => e.includes("HSN")) && (
                                      <span className="error-indicator" title={item.errors.filter(e => e.includes("HSN")).join(", ")}>⚠️</span>
                                    )}
                                  </td>
                                  <td>
                                    {item.unit}
                                    {item.errors.some(e => e.includes("Unit")) && (
                                      <span className="error-indicator" title={item.errors.filter(e => e.includes("Unit")).join(", ")}>⚠️</span>
                                    )}
                                  </td>
                                  <td>
                                    {item.taxSlab}%
                                    {item.errors.some(e => e.includes("Tax Slab")) && (
                                      <span className="error-indicator" title={item.errors.filter(e => e.includes("Tax Slab")).join(", ")}>⚠️</span>
                                    )}
                                  </td>
                                  <td>
                                    {item.description?.substring(0, 20)}{item.description?.length > 20 ? '...' : ''}
                                    {item.errors.some(e => e.includes("Description")) && (
                                      <span className="error-indicator" title={item.errors.filter(e => e.includes("Description")).join(", ")}>⚠️</span>
                                    )}
                                  </td>
                                  <td>
                                    {item.isValid ? (
                                      <span className="status-valid">Valid</span>
                                    ) : (
                                      <span className="status-invalid" title={item.errors.join("\n")}>
                                        Invalid ({item.errors.length} error{item.errors.length > 1 ? 's' : ''})
                                      </span>
                                    )}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                        {previewData.length > 10 && (
                          <p className="more-rows">... and {previewData.length - 10} more rows</p>
                        )}
                      </div>
                    )}
                  </>
                )}
              </>
            ) : (
              <>
                {/* Results Section */}
                <div className="upload-results">
                  <div className="results-summary">
                    <div className="result-card success">
                      <FaCheckCircle />
                      <div className="result-info">
                        <span className="result-count">{uploadResults.successCount}</span>
                        <span className="result-label">Items Saved Successfully</span>
                      </div>
                    </div>
                    <div className="result-card failed">
                      <FaExclamationCircle />
                      <div className="result-info">
                        <span className="result-count">{uploadResults.failedCount}</span>
                        <span className="result-label">Items Failed</span>
                      </div>
                    </div>
                    <div className="result-card total">
                      <FaLayerGroup />
                      <div className="result-info">
                        <span className="result-count">{uploadResults.totalProcessed}</span>
                        <span className="result-label">Total Processed</span>
                      </div>
                    </div>
                  </div>

                  {uploadResults.failedCount > 0 && uploadResults.errors && (
                    <div className="errors-section">
                      <h4>Error Details</h4>
                      <div className="errors-table-wrapper">
                        <table className="errors-table">
                          <thead>
                            <tr>
                              <th>Row</th>
                              <th>Item Name</th>
                              <th>Error</th>
                            </tr>
                          </thead>
                          <tbody>
                            {uploadResults.errors.slice(0, 5).map((error, index) => (
                              <tr key={index}>
                                <td>{error.row}</td>
                                <td>{error.itemName}</td>
                                <td>{error.errorMessage}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                      {uploadResults.errors.length > 5 && (
                        <p className="more-rows">... and {uploadResults.errors.length - 5} more errors</p>
                      )}
                    </div>
                  )}
                </div>
              </>
            )}
          </div>

          <div className="modal-footer">
            {!uploadResults ? (
              <>
                <button className="cancel-btn" onClick={closeBulkUploadModal}>
                  Cancel
                </button>
                <button
                  className="upload-btn"
                  onClick={handleBulkUpload}
                  disabled={!uploadedFile || previewData.length === 0 || isUploading}
                >
                  {isUploading ? (
                    <>
                      <FaSpinner className="spinner" /> Uploading...
                    </>
                  ) : (
                    <>
                      <FaCloudUploadAlt /> Upload Items
                    </>
                  )}
                </button>
              </>
            ) : (
              <>
                {uploadResults.failedCount > 0 && (
                  <button className="download-error-btn" onClick={downloadBulkErrorReport}>
                    <FaDownload /> Download Error Report
                  </button>
                )}
                <button className="done-btn" onClick={closeBulkUploadModal}>
                  Done
                </button>
                <button className="upload-more-btn" onClick={resetBulkUpload}>
                  Upload More
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <Navbar>
      <ToastContainer position="top-center" autoClose={3000} />
      <div className="main">
        {/* TABS SECTION */}
        <div className="tabs-container">
          <button
            className={`tab-btn ${activeTab === "items" ? "active" : ""}`}
            onClick={() => setActiveTab("items")}
          >
            <FaCubes /> Items
          </button>
          <button
            className={`tab-btn ${activeTab === "units" ? "active" : ""}`}
            onClick={() => setActiveTab("units")}
          >
            <FaLayerGroup /> Units
          </button>
        </div>

        {/* ITEMS TAB */}
        {activeTab === "items" && (
          <>
            <div className="page-header">
              <h2>Item List</h2>
              <div className="right-section">
                <div className="search-container">
                  <FaSearch className="search-icon" />
                  <input
                    type="text"
                    placeholder="Search Items..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                  />
                </div>
                <div className="action-buttons-group">
                  <button className="bulk-upload-btn" onClick={() => setShowBulkUploadModal(true)}>
                    <FaCloudUploadAlt /> Bulk Upload
                  </button>
                  <button className="export-all-btn" onClick={exportAllAsExcel}>
                    <FaFileExcel /> Export All
                  </button>
                  <button className="add-btn" onClick={() => setShowForm(!showForm)}>
                    <FaPlus /> {showForm ? "Close" : "Add Item"}
                  </button>
                </div>
              </div>
            </div>

            {showForm && (
              <div className="form-container premium">
                <h2>Add Items (Batch Entry)</h2>

                <div className="batch-table-container">
                  <div className="batch-table-wrapper">
                    <table className="batch-table">
                      <thead>
                        <tr>
                          <th style={{ width: "25%" }}>Item Name *</th>
                          <th style={{ width: "8%" }}>Min Qty *</th>
                          <th style={{ width: "12%" }}>HSN Code *</th>
                          <th style={{ width: "13%" }}>Unit *</th>
                          <th style={{ width: "10%" }}>Tax Slab *</th>
                          <th style={{ width: "30%" }}>Description *</th>
                          <th style={{ width: "5%" }}>Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {batchItems.map((item) => (
                          <tr key={item.id}>
                            <td>
                              <input
                                type="text"
                                value={item.itemName}
                                onChange={(e) => updateBatchItem(item.id, "itemName", e.target.value)}
                                className={item.errors.itemName ? "error-input" : ""}
                                placeholder="Enter item name"
                              />
                              {item.errors.itemName && <span className="error-text">{item.errors.itemName}</span>}
                            </td>
                            <td>
                              <input
                                type="number"
                                value={item.minimumQty}
                                onChange={(e) => updateBatchItem(item.id, "minimumQty", e.target.value)}
                                className={item.errors.minimumQty ? "error-input" : ""}
                                placeholder="Qty"
                                min="1"
                              />
                              {item.errors.minimumQty && <span className="error-text">{item.errors.minimumQty}</span>}
                            </td>
                            <td>
                              <input
                                type="text"
                                value={item.hsnCode}
                                onChange={(e) => updateBatchItem(item.id, "hsnCode", e.target.value)}
                                className={item.errors.hsnCode ? "error-input" : ""}
                                placeholder="HSN"
                              />
                              {item.errors.hsnCode && <span className="error-text">{item.errors.hsnCode}</span>}
                            </td>
                            <td>
                              <select
                                value={item.unit}
                                onChange={(e) => updateBatchItem(item.id, "unit", e.target.value)}
                                className={item.errors.unit ? "error-input" : ""}
                              >
                                <option value="">Select Unit</option>
                                {units.map((unit) => (
                                  <option key={unit.unitId} value={unit.unitName}>
                                    {capitalizeFirstLetter(unit.unitName)}
                                  </option>
                                ))}
                              </select>
                              {item.errors.unit && <span className="error-text">{item.errors.unit}</span>}
                            </td>
                            <td>
                              <select
                                value={item.taxSlab}
                                onChange={(e) => updateBatchItem(item.id, "taxSlab", e.target.value)}
                                className={item.errors.taxSlab ? "error-input" : ""}
                              >
                                <option value="">Select</option>
                                {TAX_SLABS.map((slab, index) => (
                                  <option key={index} value={slab.value}>
                                    {slab.label}
                                  </option>
                                ))}
                              </select>
                              {item.errors.taxSlab && <span className="error-text">{item.errors.taxSlab}</span>}
                            </td>
                            <td>
                              <textarea
                                value={item.description}
                                onChange={(e) => updateBatchItem(item.id, "description", e.target.value)}
                                className={item.errors.description ? "error-input" : ""}
                                placeholder="Enter description"
                                rows="2"
                              />
                              {item.errors.description && <span className="error-text">{item.errors.description}</span>}
                            </td>
                            <td>
                              <button
                                type="button"
                                className="remove-row-btn"
                                onClick={() => removeBatchRow(item.id)}
                                title="Remove item"
                              >
                                <FaTrashAlt />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <div className="batch-actions">
                    <button type="button" className="add-row-btn" onClick={addBatchRow}>
                      <FaPlus /> Add Another Item
                    </button>

                    {isSaving && (
                      <div className="progress-indicator">
                        <FaSpinner className="spinner" />
                        <span>Saving {saveProgress.current} of {saveProgress.total} items...</span>
                        <div className="progress-bar">
                          <div
                            className="progress-fill"
                            style={{ width: `${(saveProgress.current / saveProgress.total) * 100}%` }}
                          />
                        </div>
                      </div>
                    )}

                    <button
                      type="button"
                      className="save-all-btn"
                      onClick={saveAllBatchItems}
                      disabled={isSaving}
                    >
                      <FaSaveAll /> {isSaving ? "Saving..." : "Save All Items"}
                    </button>
                  </div>
                </div>
              </div>
            )}

            <div className="data-table">
              <table>
                <thead>
                  <tr>
                    <th>Item Name</th>
                    <th>Min Qty</th>
                    <th>HSN Code</th>
                    <th>Unit</th>
                    <th>Tax Slab</th>
                    <th>Description</th>
                  </tr>
                </thead>
                <tbody>
                  {paginatedItems.map((item, index) => (
                    <tr
                      key={item.itemId || index}
                      className={selectedItem === item.itemId ? 'selected' : ''}
                      onClick={() => selectItem(item.itemId)}
                    >
                      <td>{item.itemName}</td>
                      <td>{item.minimumQty}</td>
                      <td>{item.hsnCode}</td>
                      <td>{capitalizeFirstLetter(item.unit)}</td>
                      <td>{item.taxSlab}%</td>
                      <td>{item.description}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {hasMoreItems && (
                <div className="load-more-container">
                  <button className="load-more-btn" onClick={loadMoreItems}>
                    Load More
                  </button>
                </div>
              )}
            </div>

            {selectedItem && (
              <ItemModal
                item={items.find(i => i.itemId === selectedItem)}
                onClose={() => setSelectedItem(null)}
                onExport={exportSelectedAsPDF}
                onUpdate={handleUpdateItem}
                onDelete={handleDeleteItem}
              />
            )}
          </>
        )}

        {/* UNITS TAB */}
        {activeTab === "units" && (
          <>
            <div className="page-header">
              <h2>Unit List</h2>
              <div className="right-section">
                <div className="search-container">
                  <FaSearch className="search-icon" />
                  <input
                    type="text"
                    placeholder="Search Units..."
                    value={searchTermUnit}
                    onChange={(e) => setSearchTermUnit(e.target.value)}
                  />
                </div>
                <div className="action-buttons-group">
                  <button className="export-all-btn" onClick={exportAllUnitsAsExcel}>
                    <FaFileExcel /> Export All
                  </button>
                  <button className="add-btn" onClick={() => setShowUnitForm(!showUnitForm)}>
                    <FaPlus /> {showUnitForm ? "Close" : "Add Unit"}
                  </button>
                </div>
              </div>
            </div>

            {showUnitForm && (
              <div className="form-container premium">
                <h2>Add Units</h2>

                <div className="single-unit-section">
                  <h3>Add Single Unit</h3>
                  <div className="single-unit-form">
                    <input
                      type="text"
                      placeholder="Enter unit name (e.g., Kilogram, Meter, Liter)"
                      value={singleUnitName}
                      onChange={(e) => setSingleUnitName(e.target.value)}
                      className="single-unit-input"
                    />
                    <button
                      type="button"
                      className="save-single-btn"
                      onClick={saveSingleUnit}
                      disabled={isSavingSingleUnit}
                    >
                      {isSavingSingleUnit ? <FaSpinner className="spinner" /> : <FaSave />}
                      {isSavingSingleUnit ? "Saving..." : "Save Unit"}
                    </button>
                  </div>
                </div>

                <hr className="divider" />

                <div className="batch-units-section">
                  <h3>Add Multiple Units</h3>
                  <div className="batch-table-container">
                    <div className="batch-table-wrapper">
                      <table className="batch-table">
                        <thead>
                          <tr>
                            <th style={{ width: "85%" }}>Unit Name *</th>
                            <th style={{ width: "15%" }}>Action</th>
                          </tr>
                        </thead>
                        <tbody>
                          {batchUnits.map((unit) => (
                            <tr key={unit.id}>
                              <td>
                                <input
                                  type="text"
                                  value={unit.unitName}
                                  onChange={(e) => updateBatchUnit(unit.id, "unitName", e.target.value)}
                                  className={unit.errors.unitName ? "error-input" : ""}
                                  placeholder="Enter unit name"
                                />
                                {unit.errors.unitName && <span className="error-text">{unit.errors.unitName}</span>}
                              </td>
                              <td>
                                <button
                                  type="button"
                                  className="remove-row-btn"
                                  onClick={() => removeBatchUnitRow(unit.id)}
                                  title="Remove unit"
                                >
                                  <FaTrashAlt />
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    <div className="batch-actions">
                      <button type="button" className="add-row-btn" onClick={addBatchUnitRow}>
                        <FaPlus /> Add Another Unit
                      </button>

                      {isSavingUnits && (
                        <div className="progress-indicator">
                          <FaSpinner className="spinner" />
                          <span>Saving units...</span>
                        </div>
                      )}

                      <button
                        type="button"
                        className="save-all-btn"
                        onClick={saveAllBatchUnits}
                        disabled={isSavingUnits}
                      >
                        <FaSaveAll /> {isSavingUnits ? "Saving..." : "Save All Units"}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            <div className="data-table">
              <table>
                <thead>
                  <tr>
                    <th>Unit Name</th>
                    <th>Created At</th>
                  </tr>
                </thead>
                <tbody>
                  {paginatedUnits.map((unit, index) => (
                    <tr
                      key={unit.unitId || index}
                      className={selectedUnit === unit.unitId ? 'selected' : ''}
                      onClick={() => selectUnit(unit.unitId)}
                    >
                      <td>{capitalizeFirstLetter(unit.unitName)}</td>
                      <td>{new Date(unit.createdAt).toLocaleDateString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {hasMoreUnits && (
                <div className="load-more-container">
                  <button className="load-more-btn" onClick={loadMoreUnits}>
                    Load More
                  </button>
                </div>
              )}
            </div>

            {selectedUnit && (
              <UnitModal
                unit={units.find(u => u.unitId === selectedUnit)}
                onClose={() => setSelectedUnit(null)}
                onExport={exportUnitAsPDF}
                onUpdate={handleUpdateUnit}
                onDelete={handleDeleteUnit}
              />
            )}
          </>
        )}

        {/* Bulk Upload Modal */}
        {showBulkUploadModal && <BulkUploadModal />}
      </div>
    </Navbar>
  );
};

export default Items;