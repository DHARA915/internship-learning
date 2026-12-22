
import { useMemo, useState } from 'react';

function UserManagement({ onBack }) {
  const [users, setUsers] = useState([]);
  const [userName, setUserName] = useState('');
  const [userEmail, setUserEmail] = useState('');
  const [editingId, setEditingId] = useState(null);

  // Search, sorting and pagination states
  const [search, setSearch] = useState('');
  const [sortOrder, setSortOrder] = useState('asc');
  const [currentPage, setCurrentPage] = useState(1);

  const usersPerPage = 3;

  // Create and Update User
  const handleSubmit = (e) => {
    e.preventDefault();

    if (editingId !== null) {
      setUsers(
        users.map((user) =>
          user.id === editingId
            ? { ...user, name: userName, email: userEmail }
            : user
        )
      );

      setEditingId(null);
    } else {
      setUsers([
        ...users,
        {
          id: Date.now(),
          name: userName,
          email: userEmail
        }
      ]);
    }

    setUserName('');
    setUserEmail('');
    setCurrentPage(1);
  };

  // Edit User
  const handleEdit = (user) => {
    setEditingId(user.id);
    setUserName(user.name);
    setUserEmail(user.email);
  };

  // Delete User
  const handleDelete = (id) => {
    setUsers(users.filter((user) => user.id !== id));

    if (editingId === id) {
      handleCancel();
    }
  };

  // Cancel Edit
  const handleCancel = () => {
    setEditingId(null);
    setUserName('');
    setUserEmail('');
  };

  // Search and Sort Users
  const filteredUsers = useMemo(() => {
    const result = users.filter((user) =>
      `${user.name} ${user.email}`
        .toLowerCase()
        .includes(search.toLowerCase())
    );

    result.sort((a, b) => {
      const comparison = a.name.localeCompare(b.name);

      return sortOrder === 'asc' ? comparison : -comparison;
    });

    return result;
  }, [users, search, sortOrder]);

  // Pagination
  const totalPages = Math.ceil(filteredUsers.length / usersPerPage);

  const startIndex = (currentPage - 1) * usersPerPage;

  const paginatedUsers = filteredUsers.slice(
    startIndex,
    startIndex + usersPerPage
  );

  const handleSearch = (value) => {
    setSearch(value);
    setCurrentPage(1);
  };

  return (
    <div className="min-h-screen bg-slate-100 p-8">
      <div className="max-w-3xl mx-auto bg-white p-8 rounded-xl shadow-lg">

        <h1 className="text-2xl font-bold text-center mb-6">
          User Management
        </h1>

        {/* Add / Update User */}
        <form onSubmit={handleSubmit}>
          <label htmlFor="user-name">Name</label>

          <input
            id="user-name"
            required
            value={userName}
            onChange={(e) => setUserName(e.target.value)}
            className="border p-2 w-full rounded mb-4"
          />

          <label htmlFor="user-email">Email</label>

          <input
            id="user-email"
            type="email"
            required
            value={userEmail}
            onChange={(e) => setUserEmail(e.target.value)}
            className="border p-2 w-full rounded mb-4"
          />

          <button
            type="submit"
            className="bg-blue-600 text-white w-full py-2 rounded"
          >
            {editingId !== null ? 'Update User' : 'Add User'}
          </button>

          {editingId !== null && (
            <button
              type="button"
              onClick={handleCancel}
              className="text-blue-600 w-full mt-2"
            >
              Cancel Edit
            </button>
          )}
        </form>

        {/* Search */}
        <h2 className="text-xl font-semibold mt-8 mb-3">
          User List
        </h2>

        <label htmlFor="search">Search Users</label>

        <input
          id="search"
          type="text"
          placeholder="Search by name or email..."
          value={search}
          onChange={(e) => handleSearch(e.target.value)}
          className="border p-2 w-full rounded mb-4"
        />

        {/* Sorting */}
        <label htmlFor="sort">Sort by Name</label>

        <select
          id="sort"
          value={sortOrder}
          onChange={(e) => {
            setSortOrder(e.target.value);
            setCurrentPage(1);
          }}
          className="border p-2 w-full rounded mb-4"
        >
          <option value="asc">A to Z</option>
          <option value="desc">Z to A</option>
        </select>

        {/* User List */}
        {paginatedUsers.length === 0 ? (
          <p>No users found</p>
        ) : (
          paginatedUsers.map((user) => (
            <div
              key={user.id}
              className="flex justify-between items-center border p-3 mb-2 rounded"
            >
              <div>
                <p className="font-semibold">{user.name}</p>
                <p className="text-gray-500">{user.email}</p>
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => handleEdit(user)}
                  className="bg-yellow-500 text-white px-3 py-1 rounded"
                >
                  Edit
                </button>

                <button
                  type="button"
                  onClick={() => handleDelete(user.id)}
                  className="bg-red-500 text-white px-3 py-1 rounded"
                >
                  Delete
                </button>
              </div>
            </div>
          ))
        )}

        {/* Pagination */}
        {totalPages > 0 && (
          <div className="flex items-center justify-between mt-6">

            <button
              type="button"
              disabled={currentPage === 1}
              onClick={() => setCurrentPage((page) => page - 1)}
              className="bg-blue-600 text-white px-4 py-2 rounded disabled:opacity-40"
            >
              Previous
            </button>

            <p>
              Page {currentPage} of {totalPages}
            </p>

            <button
              type="button"
              disabled={currentPage === totalPages}
              onClick={() => setCurrentPage((page) => page + 1)}
              className="bg-blue-600 text-white px-4 py-2 rounded disabled:opacity-40"
            >
              Next
            </button>

          </div>
        )}

        <button
          type="button"
          onClick={onBack}
          className="text-blue-600 mt-6"
        >
          Back to Login
        </button>

      </div>
    </div>
  );
}

export default UserManagement;
