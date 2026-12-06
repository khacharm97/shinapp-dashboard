import { useState } from "react";
import {
  Card,
  CardHeader,
  CardBody,
  Typography,
  Dialog,
  DialogHeader,
  DialogBody,
  DialogFooter,
  Button,
  Switch,
  Chip,
  Input,
  Textarea
} from "@material-tailwind/react";
import { 
  useGetUsersQuery, 
  useGetUserByIdQuery, 
  useToggleBlockUserMutation, 
  useToggleVerifyUserMutation,
  useGetSkillsQuery,
  useUpdateSkillMutation,
  useCreateAdminPortfolioMutation,
  useDeleteAdminPortfolioMutation
} from "../../services/api";

import { AddUserModal } from "./AddUserModal";
import { armeniaRegions } from "../../lib/armenia-regions";

// "City, Region" or "Region"; "" if the region is unknown.
function formatLocation(place) {
  const region = armeniaRegions.find(r => r.id === place?.regionId);
  if (!region) return "";
  const city = place.cityId ? region.cities.find(c => c.id === place.cityId) : null;
  return city ? `${city.nameEn}, ${region.nameEn}` : region.nameEn;
}

// Main location first, then a master's additional ones.
function getAllLocations(userInfo) {
  if (!userInfo) return [];
  const extras = Array.isArray(userInfo.additionalLocations) ? userInfo.additionalLocations : [];
  return [userInfo, ...extras].map(formatLocation).filter(Boolean);
}

function UserDetailsModal({ open, handleOpen, userId }) {
  const { data: user, isLoading } = useGetUserByIdQuery(userId, { skip: !userId });
  const [toggleBlock] = useToggleBlockUserMutation();
  const [toggleVerify] = useToggleVerifyUserMutation();
  const { data: skillsData } = useGetSkillsQuery();
  const [updateSkill] = useUpdateSkillMutation();
  const [createPortfolio, { isLoading: isCreatingPortfolio }] = useCreateAdminPortfolioMutation();
  const [deletePortfolio, { isLoading: isDeletingPortfolio }] = useDeleteAdminPortfolioMutation();

  const [showAddPortfolio, setShowAddPortfolio] = useState(false);
  const [portTitle, setPortTitle] = useState("");
  const [portDesc, setPortDesc] = useState("");
  const [portFiles, setPortFiles] = useState([]);

  if (!open) return null;

  const isMaster = user?.roles?.includes('MASTER');
  const isCompany = user?.roles?.includes('COMPANY');

  const unapprovedSkills = user?.userInfo?.skills?.filter(skillKey => {
    const s = skillsData?.find(sd => sd.key === skillKey);
    return s && !s.approved;
  }) || [];

  const handleApproveSkill = async (skillKey) => {
    const skill = skillsData?.find(s => s.key === skillKey);
    if (skill) {
      await updateSkill({ id: skill.id, approved: true }).unwrap();
    }
  };

  const handleAddPortfolio = async () => {
    if (!portTitle || portFiles.length === 0) return;
    const formData = new FormData();
    formData.append('title', portTitle);
    formData.append('description', portDesc);
    portFiles.forEach(f => formData.append('images', f));

    try {
      await createPortfolio({ id: userId, formData }).unwrap();
      setShowAddPortfolio(false);
      setPortTitle("");
      setPortDesc("");
      setPortFiles([]);
    } catch (err) {
      console.error(err);
    }
  };

  const handleDeletePortfolio = async (portfolioId) => {
    if (confirm('Are you sure you want to delete this portfolio?')) {
      await deletePortfolio({ id: userId, portfolioId }).unwrap();
    }
  };

  return (
    <Dialog open={open} handler={handleOpen} size="md">
      <DialogHeader>User Details</DialogHeader>
      <DialogBody divider className="h-[28rem] overflow-scroll">
        {isLoading || !user ? (
          <Typography>Loading details...</Typography>
        ) : (
          <div className="flex flex-col gap-6">
            <div className="flex justify-between items-center bg-gray-50 p-4 rounded-lg">
              <div className="flex items-center gap-4">
                {user.avatarUrl ? (
                  <img src={`${import.meta.env.VITE_API_URL.replace('/api', '')}${user.avatarUrl}`} alt="avatar" className="w-16 h-16 rounded-full object-cover" />
                ) : (
                  <div className="w-16 h-16 rounded-full bg-blue-100 flex items-center justify-center text-blue-500 font-bold text-xl">{user.email?.charAt(0).toUpperCase()}</div>
                )}
                <div>
                  <Typography variant="h5" color="blue-gray">{user.name}</Typography>
                  <Typography variant="small" color="gray">{user.email} | {user.phone}</Typography>
                  <div className="flex gap-2 mt-2">
                    {user.roles?.map(role => (
                      <Chip key={role} value={role} size="sm" color={role === 'MASTER' ? 'green' : 'blue'} />
                    ))}
                  </div>
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-4">
              <Typography variant="h6" color="blue-gray">Access Control</Typography>
              <div className="flex items-center justify-between border-b pb-4">
                <div>
                  <Typography color="blue-gray" className="font-semibold">Block User</Typography>
                  <Typography variant="small" color="gray">Prevent user from logging in</Typography>
                </div>
                <Switch 
                  color="red" 
                  checked={user.isBlocked} 
                  onChange={(e) => toggleBlock({ id: user.id, isBlocked: e.target.checked })}
                />
              </div>

              {(isMaster || isCompany) && (
                <div className="flex items-center justify-between border-b pb-4">
                  <div>
                    <Typography color="blue-gray" className="font-semibold">Verify Profile</Typography>
                    <Typography variant="small" color="gray">Approve profile to show in search</Typography>
                  </div>
                  <Switch 
                    color="green" 
                    checked={!!user.verifiedAt} 
                    onChange={(e) => toggleVerify({ id: user.id, isVerified: e.target.checked })}
                  />
                </div>
              )}
            </div>

            {(isMaster || isCompany) && user.userInfo && (
              <div className="flex flex-col gap-2 mt-4">
                <Typography variant="h6" color="blue-gray">{isCompany ? 'Company Info' : 'Master Info'}</Typography>
                
                {isMaster && (
                  <>
                    <Typography variant="small"><strong>Skills:</strong> {user.userInfo.skills?.join(', ') || 'None'}</Typography>
                    <Typography variant="small"><strong>Pricing:</strong> {user.userInfo.pricingFormat} {user.userInfo.priceValue ? `- ${user.userInfo.priceValue}` : ''}</Typography>
                  </>
                )}

                {isCompany && (
                  <>
                    <Typography variant="small"><strong>Workers:</strong> {user.userInfo.workersCount || 'N/A'}</Typography>
                    <Typography variant="small"><strong>ITN:</strong> {user.userInfo.itn || 'N/A'}</Typography>
                    <Typography variant="small"><strong>Website:</strong> {user.userInfo.website || 'N/A'}</Typography>
                  </>
                )}

                <Typography variant="small"><strong>Locations:</strong> {getAllLocations(user.userInfo).join(' · ') || 'N/A'}</Typography>
                <Typography variant="small"><strong>About:</strong> {user.userInfo.about}</Typography>

                {unapprovedSkills.length > 0 && (
                  <div className="mt-4 p-4 bg-orange-50 rounded-lg border border-orange-100">
                    <Typography variant="small" className="font-bold text-orange-800 mb-2">Unapproved Custom Skills Detected:</Typography>
                    <div className="flex flex-col gap-2">
                      {unapprovedSkills.map(skillKey => {
                        const skill = skillsData?.find(sd => sd.key === skillKey);
                        return (
                          <div key={skillKey} className="flex justify-between items-center bg-white p-2 rounded shadow-sm">
                            <Typography variant="small" className="font-medium">{skill?.nameEn} ({skillKey})</Typography>
                            <Button size="sm" color="green" onClick={() => handleApproveSkill(skillKey)}>Approve</Button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
                
                <div className="mt-4 border-t pt-4">
                  <div className="flex justify-between items-center mb-2">
                    <Typography variant="h6" color="blue-gray">Portfolios ({user.portfolios?.length || 0})</Typography>
                    <Button size="sm" variant="outlined" onClick={() => setShowAddPortfolio(!showAddPortfolio)}>
                      {showAddPortfolio ? 'Cancel' : 'Add Portfolio'}
                    </Button>
                  </div>

                  {showAddPortfolio && (
                    <div className="flex flex-col gap-3 p-4 bg-gray-50 border rounded-lg mb-4">
                      <Input label="Title" value={portTitle} onChange={e => setPortTitle(e.target.value)} />
                      <Textarea label="Description" value={portDesc} onChange={e => setPortDesc(e.target.value)} />
                      <Input 
                        type="file" 
                        multiple 
                        accept="image/*" 
                        onChange={e => setPortFiles(Array.from(e.target.files).slice(0, 3))}
                        label="Images (Max 3)"
                      />
                      <Button size="sm" color="blue" onClick={handleAddPortfolio} disabled={isCreatingPortfolio || !portTitle || portFiles.length === 0}>
                        {isCreatingPortfolio ? 'Saving...' : 'Save Portfolio'}
                      </Button>
                    </div>
                  )}

                  {user.portfolios && user.portfolios.length > 0 && (
                    <div className="grid grid-cols-2 gap-4">
                      {user.portfolios.map(port => (
                        <div key={port.id} className="border p-2 rounded-lg bg-gray-50 relative group">
                          <button 
                            onClick={() => handleDeletePortfolio(port.id)}
                            disabled={isDeletingPortfolio}
                            className="absolute top-1 right-1 z-10 bg-red-500 text-white rounded-full w-6 h-6 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                          >
                            ×
                          </button>
                          {port.imageUrls && port.imageUrls.length > 0 ? (
                            <div className="flex gap-2 overflow-x-auto mb-2 pb-1">
                              {port.imageUrls.map((url, i) => (
                                <img key={i} src={`${import.meta.env.VITE_API_URL.replace('/api', '')}${url}`} className="w-24 h-24 object-cover rounded shrink-0 border border-gray-200" alt={`${port.title} - ${i + 1}`} />
                              ))}
                            </div>
                          ) : (
                            <div className="w-full h-24 bg-gray-200 rounded mb-2 flex items-center justify-center text-gray-400">No Image</div>
                          )}
                          <Typography variant="small" className="font-bold truncate">{port.title}</Typography>
                          <Typography variant="small" color="gray" className="truncate">{port.description}</Typography>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </DialogBody>
      <DialogFooter>
        <Button variant="text" color="red" onClick={handleOpen}>
          Close
        </Button>
      </DialogFooter>
    </Dialog>
  );
}

export function Users() {
  const { data: users, isLoading, error } = useGetUsersQuery();
  const [selectedUser, setSelectedUser] = useState(null);
  const [editingUser, setEditingUser] = useState(null);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);

  if (isLoading) {
    return <Typography className="p-8 text-center">Loading users...</Typography>;
  }

  if (error) {
    return <Typography color="red" className="p-8 text-center">Failed to load users</Typography>;
  }

  return (
    <div className="mt-12 mb-8 flex flex-col gap-12">
      <UserDetailsModal 
        open={!!selectedUser} 
        handleOpen={() => setSelectedUser(null)} 
        userId={selectedUser} 
      />

      <AddUserModal
        open={isAddModalOpen || !!editingUser}
        handleOpen={() => {
          setIsAddModalOpen(false);
          setEditingUser(null);
        }}
        initialData={editingUser}
      />

      <Card>
        <CardHeader variant="gradient" color="blue" className="mb-8 p-6 flex justify-between items-center">
          <Typography variant="h6" color="white">
            Users Table
          </Typography>
          <Button color="white" size="sm" onClick={() => setIsAddModalOpen(true)}>
            Add User
          </Button>
        </CardHeader>
        <CardBody className="overflow-x-scroll px-0 pt-0 pb-2">
          <table className="w-full min-w-[640px] table-auto">
            <thead>
              <tr>
                {["name", "email", "roles", "locations", "joined", "status", "action"].map((el) => (
                  <th
                    key={el}
                    className="border-b border-blue-gray-50 py-3 px-5 text-left"
                  >
                    <Typography
                      variant="small"
                      className="text-[11px] font-bold uppercase text-blue-gray-400"
                    >
                      {el}
                    </Typography>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {users?.map(
                (user, key) => {
                  const className = `py-3 px-5 ${
                    key === users.length - 1
                      ? ""
                      : "border-b border-blue-gray-50"
                  }`;

                  return (
                    <tr key={user.id} className="hover:bg-blue-gray-50 transition-colors">
                      <td className={className}>
                        <div className="flex items-center gap-4">
                          <div>
                            <Typography
                              variant="small"
                              color="blue-gray"
                              className="font-semibold"
                            >
                              {user.name || "No name"}
                            </Typography>
                          </div>
                        </div>
                      </td>
                      <td className={className}>
                        <Typography className="text-xs font-semibold text-blue-gray-600">
                          {user.email || user.phone}
                        </Typography>
                      </td>
                      <td className={className}>
                        <div className="flex gap-1">
                          {user.roles?.map(role => (
                            <Chip key={role} value={role} size="sm" variant="ghost" color={role === 'MASTER' ? 'green' : 'blue'} />
                          ))}
                        </div>
                      </td>
                      <td className={className}>
                        <div className="flex flex-col gap-0.5">
                          {getAllLocations(user.userInfo).map((loc, i) => (
                            <Typography key={i} className="text-xs font-semibold text-blue-gray-600">
                              {loc}
                            </Typography>
                          ))}
                          {getAllLocations(user.userInfo).length === 0 && (
                            <Typography className="text-xs text-blue-gray-300">—</Typography>
                          )}
                        </div>
                      </td>
                      <td className={className}>
                        <Typography className="text-xs font-semibold text-blue-gray-600">
                          {new Date(user.createdAt).toLocaleDateString()}
                        </Typography>
                      </td>
                      <td className={className}>
                        {user.isBlocked ? (
                          <Chip value="Blocked" size="sm" color="red" />
                        ) : (
                          <Chip value="Active" size="sm" color="green" />
                        )}
                      </td>
                      <td className={className}>
                        <div className="flex gap-2">
                          <Button variant="text" size="sm" onClick={() => setSelectedUser(user.id)}>
                            Details
                          </Button>
                          <Button variant="text" size="sm" color="blue" onClick={() => setEditingUser(user)}>
                            Edit
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                }
              )}
            </tbody>
          </table>
        </CardBody>
      </Card>
    </div>
  );
}

export default Users;
