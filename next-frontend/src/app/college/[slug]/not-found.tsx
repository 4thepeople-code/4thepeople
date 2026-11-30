import React from 'react';
import type { Metadata } from 'next';
import NotFoundView from '@/components/public/NotFoundView';

export const metadata: Metadata = {
  title: 'Campus Resource Not Found | 4 THE PEOPLE',
  description: 'The requested campus event, student club, or directory page could not be found.',
};

export default function CollegeNotFound() {
  return <NotFoundView />;
}
