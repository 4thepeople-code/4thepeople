import React from 'react';
import type { Metadata } from 'next';
import NotFoundView from '@/components/public/NotFoundView';

export const metadata: Metadata = {
  title: '404: Page Not Found | 4 THE PEOPLE',
  description: 'The requested collegiate page or campus club resource could not be found.',
};

export default function RootNotFound() {
  return <NotFoundView />;
}
