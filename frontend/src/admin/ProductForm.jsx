// The form used by both "Add a product" and "Edit product".
//
// Props:
//   startValues  - what the boxes show at first (empty for a new product)
//   photoRequired - true when adding (a new product needs a photo), false when editing
//   buttonText   - e.g. "Publish product"
//   onSave(formData) - called with the filled-in form; it should send it to the server
//                      and throw an Error if saving fails
import { useEffect, useState } from 'react';
import { api } from '../api';
import '../styles/admin.css';
import '../styles/cart.css';

const SIZES = ['One Size', 'XS', 'S', 'M', 'L', 'XL', 'XXL'];

function ProductForm({ startValues, photoRequired, buttonText, onSave }) {
  const [clubs, setClubs] = useState([]);
  const [clubId, setClubId] = useState(startValues.clubId);
  const [name, setName] = useState(startValues.name);
  const [description, setDescription] = useState(startValues.description);
  const [price, setPrice] = useState(startValues.price);
  const [category, setCategory] = useState(startValues.category);
  // Stock typed for each size, e.g. { M: '10', L: '5' }. An empty box means "not sold in this size".
  const [stockBySize, setStockBySize] = useState(startValues.stockBySize);
  const [photo, setPhoto] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  // Load the clubs for the drop-down.
  useEffect(() => {
    api('/clubs').then(setClubs).catch((err) => setError(err.message));
  }, []);

  function changeStock(size, value) {
    setStockBySize({ ...stockBySize, [size]: value });
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');

    // Turn { M: '10', L: '' } into [{ size: 'M', stock: 10 }], skipping empty boxes.
    const sizes = [];
    for (const size of SIZES) {
      const typed = stockBySize[size];
      if (typed !== undefined && typed !== '') {
        sizes.push({ size: size, stock: Number(typed) });
      }
    }
    if (sizes.length === 0) {
      setError('Enter the stock for at least one size.');
      return;
    }

    // A form with a file must be sent as FormData. FormData only holds text,
    // so the sizes list is turned into a JSON string; the server turns it back.
    const formData = new FormData();
    formData.append('clubId', clubId);
    formData.append('name', name);
    formData.append('description', description);
    formData.append('price', price);
    formData.append('category', category);
    formData.append('sizes', JSON.stringify(sizes));
    formData.append('originalStock', JSON.stringify(startValues.stockBySize));
    if (photo) {
      formData.append('image', photo);
    }

    setSaving(true);
    try {
      await onSave(formData);
    } catch (err) {
      setError(err.message);
    }
    setSaving(false);
  }

  return (
    <form onSubmit={handleSubmit} className="panel product-form">
      {error && <p role="alert" className="notice notice-error">{error}</p>}

      <label className="field">
        Club
        <select required className="input" value={clubId} onChange={(e) => setClubId(e.target.value)}>
          <option value="">Choose the club selling this item</option>
          {clubs.map((club) => <option key={club.id} value={club.id}>{club.name}</option>)}
        </select>
      </label>
      <label className="field">
        Item name
        <input type="text" className="input" placeholder="e.g. PECFEST Official Hoodie" required value={name} onChange={(e) => setName(e.target.value)} />
      </label>
      <label className="field">
        Description
        <textarea className="input" rows="4" required value={description} onChange={(e) => setDescription(e.target.value)} />
      </label>
      <div className="form-row">
        <label className="field">
          Price (₹)
          <input type="number" min="0" step="0.01" className="input" required value={price} onChange={(e) => setPrice(e.target.value)} />
        </label>
        <label className="field">
          Category
          <input type="text" className="input" placeholder="e.g. Hoodies" required value={category} onChange={(e) => setCategory(e.target.value)} />
        </label>
      </div>

      <fieldset className="fieldset">
        <legend>Stock per size</legend>
        <p className="field-hint">Leave a size blank if it is not sold. Use One Size for mugs and stickers.</p>
        <div className="size-stock-grid">
          {SIZES.map((size) => (
            <label key={size} className="field">
              {size}
              <input
                type="number" min="0" step="1" placeholder="–" className="input"
                value={stockBySize[size] || ''}
                onChange={(e) => changeStock(size, e.target.value)}
              />
            </label>
          ))}
        </div>
      </fieldset>

      <label className="field file-drop">
        {photoRequired ? 'Product photo' : 'Replace photo (optional)'}
        <input type="file" accept="image/jpeg,image/png,image/webp" required={photoRequired} onChange={(e) => setPhoto(e.target.files[0])} />
        <span className="field-hint">Uploaded to Cloudinary. JPG, PNG or WebP, up to 5 MB.</span>
      </label>

      <button type="submit" disabled={saving} className="btn">
        {saving ? 'Saving…' : buttonText}
      </button>
    </form>
  );
}

export default ProductForm;
