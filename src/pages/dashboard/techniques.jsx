import React, { useMemo, useState } from "react";
import {
  Card,
  CardHeader,
  CardBody,
  Typography,
  Button,
  IconButton,
  Dialog,
  DialogHeader,
  DialogBody,
  DialogFooter,
  Input,
  Textarea,
  Select,
  Option,
} from "@material-tailwind/react";
import { PlusIcon, PencilIcon, TrashIcon, PhotoIcon, XMarkIcon } from "@heroicons/react/24/solid";
import {
  useGetTechniquesQuery,
  useCreateTechniqueMutation,
  useUpdateTechniqueMutation,
  useDeleteTechniqueMutation,
  useGetUsersQuery,
} from "@/services/api";

const MAX_IMAGES = 3;

const EMPTY_FORM = {
  id: null,
  ownerId: "",
  name: "",
  description: "",
  priceType: "HOURLY",
  price: "",
};

// Older uploads were stored as paths; newer ones are full URLs.
const imageSrc = (url) =>
  url?.startsWith("http") ? url : `${(import.meta.env.VITE_API_URL || "").replace("/api", "")}${url}`;

const formatPrice = (t) =>
  `${Number(t.price).toLocaleString()} ֏${t.priceType === "HOURLY" ? " / hr" : ""}`;

export function Techniques() {
  const { data: techniques, isLoading, isError } = useGetTechniquesQuery();
  const { data: users } = useGetUsersQuery();

  const [createTechnique, { isLoading: isCreating }] = useCreateTechniqueMutation();
  const [updateTechnique, { isLoading: isUpdating }] = useUpdateTechniqueMutation();
  const [deleteTechnique] = useDeleteTechniqueMutation();

  const [open, setOpen] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [existingImages, setExistingImages] = useState([]);
  const [selectedFiles, setSelectedFiles] = useState([]);
  const [previewUrls, setPreviewUrls] = useState([]);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");

  // Anyone can list equipment on the site, so any non-admin user can own it.
  const owners = useMemo(
    () => (users || []).filter((u) => !u.roles?.includes("ADMIN") && !u.isGuest),
    [users],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return techniques || [];
    return (techniques || []).filter(
      (t) =>
        t.name?.toLowerCase().includes(q) ||
        t.owner?.name?.toLowerCase().includes(q) ||
        t.owner?.email?.toLowerCase().includes(q) ||
        t.owner?.phone?.includes(q),
    );
  }, [techniques, search]);

  const closeDialog = () => {
    previewUrls.forEach((u) => URL.revokeObjectURL(u));
    setOpen(false);
  };

  const resetForm = () => {
    setFormData(EMPTY_FORM);
    setExistingImages([]);
    setSelectedFiles([]);
    setPreviewUrls([]);
    setError("");
  };

  const handleAddClick = () => {
    resetForm();
    setIsEditing(false);
    setOpen(true);
  };

  const handleEditClick = (technique) => {
    resetForm();
    setFormData({
      id: technique.id,
      ownerId: technique.ownerId,
      name: technique.name || "",
      description: technique.description || "",
      priceType: technique.priceType || "HOURLY",
      price: String(technique.price ?? ""),
    });
    setExistingImages(technique.imageUrls || []);
    setIsEditing(true);
    setOpen(true);
  };

  const handleDeleteClick = async (technique) => {
    const extra = technique.ordersCount
      ? `\n\nIt has ${technique.ordersCount} order(s); they will be kept but no longer linked to this technique.`
      : "";
    if (!window.confirm(`Delete "${technique.name}"?${extra}`)) return;
    try {
      await deleteTechnique(technique.id).unwrap();
    } catch (e) {
      window.alert(e?.data?.message || "Failed to delete technique.");
    }
  };

  const handleFileChange = (e) => {
    const files = Array.from(e.target.files || []);
    e.target.value = "";
    if (existingImages.length + selectedFiles.length + files.length > MAX_IMAGES) {
      setError(`You can upload up to ${MAX_IMAGES} images.`);
      return;
    }
    setError("");
    setSelectedFiles((prev) => [...prev, ...files]);
    setPreviewUrls((prev) => [...prev, ...files.map((f) => URL.createObjectURL(f))]);
  };

  const removeSelectedFile = (index) => {
    URL.revokeObjectURL(previewUrls[index]);
    setSelectedFiles((prev) => prev.filter((_, i) => i !== index));
    setPreviewUrls((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.ownerId) {
      setError("Please choose an owner.");
      return;
    }
    const price = Number(formData.price);
    if (!Number.isFinite(price) || price < 0) {
      setError("Price must be a positive number.");
      return;
    }

    const body = new FormData();
    body.append("ownerId", formData.ownerId);
    body.append("name", formData.name.trim());
    body.append("description", formData.description);
    body.append("priceType", formData.priceType);
    body.append("price", String(price));
    selectedFiles.forEach((file) => body.append("images", file));
    existingImages.forEach((url) => body.append("existingImages", url));

    try {
      if (isEditing) {
        await updateTechnique({ id: formData.id, body }).unwrap();
      } else {
        await createTechnique(body).unwrap();
      }
      closeDialog();
    } catch (err) {
      setError(err?.data?.message || "Failed to save technique.");
    }
  };

  if (isLoading) return <div className="mt-12">Loading...</div>;
  if (isError) return <div className="mt-12 text-red-500">Failed to load techniques.</div>;

  const columns = ["image", "name", "owner", "price", "orders", "created", "action"];

  return (
    <div className="mt-12 mb-8 flex flex-col gap-12">
      <Card>
        <CardHeader variant="gradient" color="gray" className="mb-8 p-6 flex flex-wrap gap-4 justify-between items-center">
          <Typography variant="h6" color="white">
            Techniques ({techniques?.length ?? 0})
          </Typography>
          <div className="flex items-center gap-3">
            <div className="w-64">
              <Input
                label="Search name or owner"
                color="white"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <Button onClick={handleAddClick} className="flex items-center gap-3" size="sm">
              <PlusIcon strokeWidth={2} className="h-4 w-4" /> Add Technique
            </Button>
          </div>
        </CardHeader>
        <CardBody className="overflow-x-scroll px-0 pt-0 pb-2">
          <table className="w-full min-w-[640px] table-auto">
            <thead>
              <tr>
                {columns.map((el) => (
                  <th key={el} className="border-b border-blue-gray-50 py-3 px-5 text-left">
                    <Typography variant="small" className="text-[11px] font-bold uppercase text-blue-gray-400">
                      {el}
                    </Typography>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={columns.length} className="py-8 text-center">
                    <Typography className="text-sm text-blue-gray-400">No techniques found.</Typography>
                  </td>
                </tr>
              )}
              {filtered.map((technique, key) => {
                const className = `py-3 px-5 ${key === filtered.length - 1 ? "" : "border-b border-blue-gray-50"}`;
                const cover = technique.imageUrls?.[0];
                return (
                  <tr key={technique.id}>
                    <td className={className}>
                      {cover ? (
                        <img src={imageSrc(cover)} alt={technique.name} className="w-14 h-10 rounded object-cover" />
                      ) : (
                        <div className="w-14 h-10 rounded bg-blue-gray-50 flex items-center justify-center">
                          <PhotoIcon className="w-5 h-5 text-blue-gray-300" />
                        </div>
                      )}
                    </td>
                    <td className={className}>
                      <Typography className="text-xs font-semibold text-blue-gray-600">{technique.name}</Typography>
                      {technique.description && (
                        <Typography className="text-xs text-blue-gray-400 line-clamp-1 max-w-[260px]">
                          {technique.description}
                        </Typography>
                      )}
                    </td>
                    <td className={className}>
                      <Typography className="text-xs font-semibold text-blue-gray-600">
                        {technique.owner?.name || technique.owner?.email || "Unknown"}
                      </Typography>
                      <Typography className="text-xs text-blue-gray-400">
                        {technique.owner?.phone || technique.owner?.email || ""}
                      </Typography>
                    </td>
                    <td className={className}>
                      <Typography className="text-xs font-semibold text-blue-gray-600">{formatPrice(technique)}</Typography>
                    </td>
                    <td className={className}>
                      <Typography className="text-xs font-semibold text-blue-gray-600">{technique.ordersCount ?? 0}</Typography>
                    </td>
                    <td className={className}>
                      <Typography className="text-xs font-semibold text-blue-gray-600">
                        {new Date(technique.createdAt).toLocaleDateString()}
                      </Typography>
                    </td>
                    <td className={className}>
                      <IconButton variant="text" color="blue-gray" onClick={() => handleEditClick(technique)}>
                        <PencilIcon className="h-4 w-4" />
                      </IconButton>
                      <IconButton variant="text" color="red" onClick={() => handleDeleteClick(technique)}>
                        <TrashIcon className="h-4 w-4" />
                      </IconButton>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </CardBody>
      </Card>

      <Dialog open={open} handler={closeDialog} className="max-h-[90vh]">
        <form onSubmit={handleSubmit} className="flex flex-col overflow-hidden">
          <DialogHeader>{isEditing ? "Edit" : "Add"} Technique</DialogHeader>
          <DialogBody divider className="flex flex-col gap-4 max-h-[65vh] overflow-y-auto">
            <Select
              label="Owner"
              value={formData.ownerId}
              onChange={(val) => setFormData((f) => ({ ...f, ownerId: val }))}
            >
              {owners.map((u) => (
                <Option key={u.id} value={u.id}>
                  {(u.name || u.email || u.phone) + (u.phone && u.name ? ` (${u.phone})` : "")}
                </Option>
              ))}
            </Select>
            <Input
              label="Name"
              value={formData.name}
              onChange={(e) => setFormData((f) => ({ ...f, name: e.target.value }))}
              required
            />
            <Textarea
              label="Description"
              value={formData.description}
              onChange={(e) => setFormData((f) => ({ ...f, description: e.target.value }))}
            />
            <div className="grid grid-cols-2 gap-4">
              <Select
                label="Price type"
                value={formData.priceType}
                onChange={(val) => setFormData((f) => ({ ...f, priceType: val }))}
              >
                <Option value="HOURLY">Per hour</Option>
                <Option value="FIXED">Fixed</Option>
              </Select>
              <Input
                type="number"
                min="0"
                step="any"
                label="Price (AMD)"
                value={formData.price}
                onChange={(e) => setFormData((f) => ({ ...f, price: e.target.value }))}
                required
              />
            </div>

            <div className="flex flex-col gap-2 mt-2">
              <Typography variant="small" color="blue-gray" className="font-medium">
                Images (max {MAX_IMAGES})
              </Typography>
              <div className="flex flex-wrap gap-4">
                {existingImages.map((url, i) => (
                  <div key={`existing-${url}`} className="relative group w-24 h-24 rounded-lg overflow-hidden border border-gray-300">
                    <img src={imageSrc(url)} alt={`Image ${i + 1}`} className="w-full h-full object-cover" />
                    <button
                      type="button"
                      onClick={() => setExistingImages((prev) => prev.filter((_, idx) => idx !== i))}
                      className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white"
                    >
                      <XMarkIcon className="w-6 h-6" />
                    </button>
                  </div>
                ))}
                {previewUrls.map((url, i) => (
                  <div key={`new-${url}`} className="relative group w-24 h-24 rounded-lg overflow-hidden border border-gray-300">
                    <img src={url} alt={`New ${i + 1}`} className="w-full h-full object-cover" />
                    <button
                      type="button"
                      onClick={() => removeSelectedFile(i)}
                      className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white"
                    >
                      <XMarkIcon className="w-6 h-6" />
                    </button>
                  </div>
                ))}
                {existingImages.length + selectedFiles.length < MAX_IMAGES && (
                  <label className="w-24 h-24 flex flex-col items-center justify-center border-2 border-dashed border-gray-400 rounded-lg cursor-pointer hover:bg-gray-50 transition-colors text-gray-500 hover:text-gray-700">
                    <PhotoIcon className="w-6 h-6 mb-1" />
                    <span className="text-xs font-medium">Upload</span>
                    <input type="file" accept="image/*" multiple className="hidden" onChange={handleFileChange} />
                  </label>
                )}
              </div>
            </div>

            {error && (
              <Typography variant="small" color="red" className="font-medium">
                {error}
              </Typography>
            )}
          </DialogBody>
          <DialogFooter>
            <Button variant="text" color="red" onClick={closeDialog} className="mr-1">
              <span>Cancel</span>
            </Button>
            <Button variant="gradient" color="green" type="submit" disabled={isCreating || isUpdating}>
              <span>{isCreating || isUpdating ? "Saving..." : isEditing ? "Save" : "Add"}</span>
            </Button>
          </DialogFooter>
        </form>
      </Dialog>
    </div>
  );
}

export default Techniques;
