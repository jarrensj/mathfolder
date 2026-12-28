import Folder from './components/Folder';

export default function Home() {
  const discordUrl = process.env.DISCORD_URL?.trim();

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
    ...(discordUrl
      ? [
          {
            name: 'discord',
            href: discordUrl,
            iconType: 'link' as const
          }
        ]
      : []),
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
