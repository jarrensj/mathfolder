import Folder from './components/Folder';

function getDiscordUrl(): string | undefined {
  const raw = process.env.DISCORD_URL?.trim();
  if (!raw) return undefined;

  try {
    const url = new URL(raw);
    if (url.protocol === 'http:' || url.protocol === 'https:') {
      return url.toString();
    }
  } catch {
    return undefined;
  }

  return undefined;
}

export default function Home() {
  const discordUrl = getDiscordUrl();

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
    },
    ...(discordUrl
      ? [
          {
            name: 'discord',
            href: discordUrl,
            iconType: 'link' as const
          }
        ]
      : [])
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
