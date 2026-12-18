import { useEffect, useState } from 'react';
import PageHeader from '../components/common/PageHeader';
import ProductForm from '../components/products/ProductForm';
import { fetchProducts } from '../lib/products';

export default function AddProduct() {
  const [categories, setCategories] = useState([]);

  useEffect(() => {
    let active = true;
    fetchProducts()
      .then((rows) => {
        if (!active) return;
        setCategories([...new Set((rows || []).map((row) => row.category).filter(Boolean))]);
      })
      .catch(() => {
        /* category suggestions are optional */
      });
    return () => { active = false; };
  }, []);

  return (
    <>
      <PageHeader
        backTo="/products"
        backLabel="Back to products"
        eyebrow="CATALOGUE"
        title="Add product"
        subtitle="Create a new fragrance. Required fields are marked with an asterisk."
      />
      <ProductForm categories={categories} />
    </>
  );
}
