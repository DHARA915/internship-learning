
import { describe, it, expect } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ProductManager from '../components/ProductManager.jsx';

describe('ProductManager CRUD Operations', () => {
  it('should display the initial product list', () => {
    render(<ProductManager />);

    expect(
      screen.getByRole('heading', { name: 'Product Management' })
    ).toBeInTheDocument();

    expect(screen.getByText('Laptop')).toBeInTheDocument();
    expect(screen.getByText('Mobile')).toBeInTheDocument();

    expect(screen.getByText('$500')).toBeInTheDocument();
    expect(screen.getByText('$300')).toBeInTheDocument();
  });

  it('should create a new product', async () => {
    const user = userEvent.setup();

    render(<ProductManager />);

    await user.type(
      screen.getByLabelText('Product Name'),
      'Keyboard'
    );

    await user.type(
      screen.getByLabelText('Product Price'),
      '100'
    );

    await user.click(
      screen.getByRole('button', { name: 'Add Product' })
    );

    expect(screen.getByText('Keyboard')).toBeInTheDocument();
    expect(screen.getByText('$100')).toBeInTheDocument();
  });

  it('should show validation error for invalid product data', async () => {
    const user = userEvent.setup();

    render(<ProductManager />);

    await user.click(
      screen.getByRole('button', { name: 'Add Product' })
    );

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Please enter a valid product name and price'
    );
  });

  it('should update an existing product', async () => {
    const user = userEvent.setup();

    render(<ProductManager />);

    await user.click(
      screen.getByRole('button', { name: 'Edit Laptop' })
    );

    const nameInput = screen.getByLabelText('Product Name');
    const priceInput = screen.getByLabelText('Product Price');

    expect(nameInput).toHaveValue('Laptop');
    expect(priceInput).toHaveValue(500);

    await user.clear(nameInput);
    await user.type(nameInput, 'Gaming Laptop');

    await user.clear(priceInput);
    await user.type(priceInput, '900');

    await user.click(
      screen.getByRole('button', { name: 'Update Product' })
    );

    expect(screen.getByText('Gaming Laptop')).toBeInTheDocument();
    expect(screen.getByText('$900')).toBeInTheDocument();

    expect(screen.queryByText('Laptop')).not.toBeInTheDocument();
  });

  it('should delete a product', async () => {
    const user = userEvent.setup();

    render(<ProductManager />);

    await user.click(
      screen.getByRole('button', { name: 'Delete Laptop' })
    );

    expect(screen.queryByText('Laptop')).not.toBeInTheDocument();
    expect(screen.queryByText('$500')).not.toBeInTheDocument();

    expect(screen.getByText('Mobile')).toBeInTheDocument();
  });

  it('should display an empty message when all products are deleted', async () => {
    const user = userEvent.setup();

    render(<ProductManager />);

    await user.click(
      screen.getByRole('button', { name: 'Delete Laptop' })
    );

    await user.click(
      screen.getByRole('button', { name: 'Delete Mobile' })
    );

    expect(screen.getByText('No products available')).toBeInTheDocument();
  });

  it('should cancel editing without updating the product', async () => {
    const user = userEvent.setup();

    render(<ProductManager />);

    await user.click(
      screen.getByRole('button', { name: 'Edit Laptop' })
    );

    const nameInput = screen.getByLabelText('Product Name');

    await user.clear(nameInput);
    await user.type(nameInput, 'Changed Laptop');

    await user.click(
      screen.getByRole('button', { name: 'Cancel Edit' })
    );

    expect(screen.getByText('Laptop')).toBeInTheDocument();
    expect(screen.queryByText('Changed Laptop')).not.toBeInTheDocument();

    expect(
      screen.getByRole('button', { name: 'Add Product' })
    ).toBeInTheDocument();
  });
});
