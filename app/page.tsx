'use client';

import React from 'react';
import Folder from './components/Folder';

export default function Home() {
  const files = [
    {
      type: 'folder' as const,
      name: 'apps',
      files: [
        {
          name: 'Color Cape',
          href: 'https://colorcape.app',
          iconType: 'link' as const
        },
        {
          name: 'capypaste',
          href: 'https://capypaste.com',
          iconType: 'link' as const
        },
        {
          name: 'MatchaFilter',
          href: 'https://matchafilter.com',
          iconType: 'link' as const
        }
      ]
    },
    {
      name: 'contact',
      href: 'mailto:contact@mathfolder.com',
      iconType: 'envelope' as const
    },
    {
      name: 'team',
      href: 'https://kwaji.com',
      iconType: 'people' as const
    }
  ];

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 flex items-center justify-center p-8">
      <div className="w-full max-w-2xl">
        <Folder 
          name="Math Folder" 
          files={files}
        />
      </div>
    </div>
  );
}
