
import { useState } from 'react';

function ProductManager() {
  const [products, setProducts] = useState([
    { id: 1, name: 'Laptop', price: 500 },
    { id: 2, name: 'Mobile', price: 300 },
  ]);

  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [error, setError] = useState('');

  const handleSubmit = (event) => {
    event.preventDefault();

    if (!name.trim() || !price || Number(price) <= 0) {
      setError('Please enter a valid product name and price');
      return;
    }

    if (editingId !== null) {
      // UPDATE
      setProducts((previousProducts) =>
        previousProducts.map((product) =>
          product.id === editingId
            ? { ...product, name: name.trim(), price: Number(price) }
            : product
        )
      );

      setEditingId(null);
    } else {
      // CREATE
      const newProduct = {
        id: Date.now(),
        name: name.trim(),
        price: Number(price),
      };

      setProducts((previousProducts) => [
        ...previousProducts,
        newProduct,
      ]);
    }

    setName('');
    setPrice('');
    setError('');
  };

  const handleEdit = (product) => {
    setEditingId(product.id);
    setName(product.name);
    setPrice(String(product.price));
    setError('');
  };

  const handleDelete = (id) => {
    setProducts((previousProducts) =>
      previousProducts.filter((product) => product.id !== id)
    );

    if (editingId === id) {
      setEditingId(null);
      setName('');
      setPrice('');
    }
  };

  const handleCancel = () => {
    setEditingId(null);
    setName('');
    setPrice('');
    setError('');
  };

  return (
    <div>
      <h2>Product Management</h2>

      <form onSubmit={handleSubmit} noValidate>
        <div>
          <label htmlFor="product-name">Product Name</label>
          <input
            id="product-name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Enter product name"
          />
        </div>

        <div>
          <label htmlFor="product-price">Product Price</label>
          <input
            id="product-price"
            type="number"
            value={price}
            onChange={(event) => setPrice(event.target.value)}
            placeholder="Enter product price"
          />
        </div>

        {error && <p role="alert">{error}</p>}

        <button type="submit">
          {editingId !== null ? 'Update Product' : 'Add Product'}
        </button>

        {editingId !== null && (
          <button type="button" onClick={handleCancel}>
            Cancel Edit
          </button>
        )}
      </form>

      <h3>Product List</h3>

      {products.length === 0 ? (
        <p>No products available</p>
      ) : (
        products.map((product) => (
          <div key={product.id}>
            <h4>{product.name}</h4>
            <p>${product.price}</p>

            <button
              type="button"
              onClick={() => handleEdit(product)}
            >
              Edit {product.name}
            </button>

            <button
              type="button"
              onClick={() => handleDelete(product.id)}
            >
              Delete {product.name}
            </button>
          </div>
        ))
      )}
    </div>
  );
}

export default ProductManager;
