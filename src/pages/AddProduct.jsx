import { useEffect, useState } from 'react';
import PageHeader from '../components/common/PageHeader';
import ProductForm from '../components/products/ProductForm';
import { fetchCategories } from '../lib/categories';

export default function AddProduct() {
  const [categories, setCategories] = useState([]);

  useEffect(() => {
    let active = true;
    fetchCategories()
      .then((rows) => {
        if (!active) return;
        setCategories((rows || []).filter((category) => category.is_active));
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
