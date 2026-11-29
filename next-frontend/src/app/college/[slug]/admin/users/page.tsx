import React, { Suspense } from 'react';
import CollegeAdminUsersClient from './CollegeAdminUsersClient';
import LoadingSpinner from '@/components/admin/LoadingSpinner';

interface PageProps {
  params: Promise<{
    slug: string;
  }>;
}

export default async function CollegeAdminUsersPage({ params }: PageProps) {
  const { slug } = await params;
  return (
    <Suspense fallback={<LoadingSpinner />}>
      <CollegeAdminUsersClient slug={slug} />
    </Suspense>
  );
}

