import React from 'react';
import Link from 'next/link';
import { File as FileIcon, Link as LinkIcon, Mail, Users } from 'lucide-react';
import { IconType } from '../types/icons';

interface FileProps {
  name: string;
  href?: string;
  iconType?: IconType;
  note?: string;
  noteHref?: string;
}

const File = ({ name, href, iconType = 'file', note, noteHref }: FileProps) => {
  const getIcon = () => {
    switch (iconType) {
      case 'link': return <LinkIcon size={16} strokeWidth={1.75} />;
      case 'envelope': return <Mail size={16} strokeWidth={1.75} />;
      case 'people': return <Users size={16} strokeWidth={1.75} />;
      default: return <FileIcon size={16} strokeWidth={1.75} />;
    }
  };

  if (!href) {
    return (
      <div className="flex items-start gap-2 p-2 rounded-md group">
        <span className="text-ink/40 shrink-0 mt-0.5">
          {getIcon()}
        </span>
        {/* Name and note never break mid-phrase; on a narrow screen the note drops below the name. */}
        <span className="flex flex-wrap items-baseline gap-x-2">
          <span className="text-ink/70 text-sm whitespace-nowrap">
            {name}
          </span>
          {note && (
            noteHref ? (
              <Link
                href={noteHref}
                target="_blank"
                rel="noopener noreferrer"
                className="text-ink/40 hover:text-accent text-xs italic whitespace-nowrap underline-offset-2 hover:underline transition-colors duration-200"
              >
                {note}
              </Link>
            ) : (
              <span className="text-ink/40 text-xs italic whitespace-nowrap">
                {note}
              </span>
            )
          )}
        </span>
      </div>
    );
  }

  const isMailto = href.startsWith('mailto:');

  return (
    <Link
      href={href}
      target={isMailto ? undefined : '_blank'}
      rel={isMailto ? undefined : 'noopener noreferrer'}
      className="flex items-center gap-2 p-2 hover:bg-ink/5 rounded-md cursor-pointer transition-all duration-200 group"
    >
      <span className="text-ink/50 group-hover:text-accent transition-colors duration-200">
        {getIcon()}
      </span>
      <span className="text-ink/80 group-hover:text-accent transition-colors duration-200 text-sm">
        {name}
      </span>
    </Link>
  );
};

export default File; 