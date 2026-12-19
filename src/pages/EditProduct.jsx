import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import PageHeader from '../components/common/PageHeader';
import ProductForm from '../components/products/ProductForm';
import { ErrorBlock, LoadingBlock } from '../components/common/StateBlocks';
import { fetchProduct } from '../lib/products';
import { fetchCategories } from '../lib/categories';
import { getErrorMessage } from '../lib/supabase';

export default function EditProduct() {
  const { id } = useParams();
  const [product, setProduct] = useState(null);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notFound, setNotFound] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [row, categoryRows] = await Promise.all([
        fetchProduct(id),
        fetchCategories(),
      ]);
      if (!row) {
        setNotFound(true);
        setProduct(null);
      } else {
        setProduct(row);
        setNotFound(false);
      }
      setCategories((categoryRows || []).filter((category) => category.is_active));
    } catch (loadError) {
      setError(getErrorMessage(loadError, 'Unable to load this product.'));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <>
      <PageHeader
        backTo="/products"
        backLabel="Back to products"
        eyebrow="CATALOGUE"
        title={product ? `Edit ${product.name}` : 'Edit product'}
        subtitle="Update pricing, stock, imagery and storefront visibility."
      />

      {loading ? (
        <LoadingBlock label="Loading product…" rows={5} />
      ) : notFound ? (
        <div className="card card-pad text-center">
          <h2 className="font-display text-[28px] font-semibold text-[var(--ink)]">Product not found</h2>
          <p className="mx-auto mt-2 max-w-md text-[13px] text-[var(--muted)]">
            This product may have been deleted. Return to the catalogue to choose another product.
          </p>
          <Link to="/products" className="btn btn-primary mt-5">Back to products</Link>
        </div>
      ) : error ? (
        <ErrorBlock title="Product could not be loaded" message={error} onRetry={load} />
      ) : product ? (
        <ProductForm key={product.id} product={product} categories={categories} />
      ) : null}
    </>
  );
}
