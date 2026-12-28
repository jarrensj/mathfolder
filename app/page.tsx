'use client';

import React from 'react';
import Backdrop from './components/Backdrop';
import Folder from './components/Folder';

export default function Home() {
  const files = [
    {
      type: 'folder' as const,
      name: 'apps',
      files: [
        {
          name: 'capypaste',
          href: 'https://capypaste.com',
          iconType: 'link' as const
        },
        {
          name: 'backlighter',
          href: 'https://backlighter.com',
          iconType: 'link' as const
        },
        {
          name: 'pnljournal',
          href: 'https://pnljournal.com',
          iconType: 'link' as const
        }
      ]
    },
    {
      type: 'folder' as const,
      name: 'trading apps',
      files: [
        {
          name: 'capytrader',
          iconType: 'file' as const,
          note: '(dm for access)',
          noteHref: 'https://x.com/jarrensj'
        },
        {
          name: 'findthewallet',
          iconType: 'file' as const,
          note: '(dm for access)',
          noteHref: 'https://x.com/jarrensj'
        },
        {
          name: 'layup searcher',
          iconType: 'file' as const,
          note: '(dm for access)',
          noteHref: 'https://x.com/jarrensj'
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
    <>
      <Backdrop />
      <div className="relative min-h-screen flex items-center justify-center p-5 sm:p-8">
        <div className="w-full max-w-2xl">
          <Folder
            name="Math Folder"
            files={files}
          />
        </div>
      </div>
    </>
  );
}
