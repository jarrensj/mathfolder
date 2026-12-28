import React, { useState } from 'react';
import { Folder as FolderIcon, ChevronRight, ChevronDown } from 'lucide-react';
import File from './File';
import { IconType } from '../types/icons';

interface SubFolderProps {
  name: string;
  files: Array<{
    name: string;
    href?: string;
    iconType?: IconType;
    note?: string;
    noteHref?: string;
  }>;
}

const SubFolder = ({ name, files }: SubFolderProps) => {
  const [isOpen, setIsOpen] = useState(false);

  const toggleFolder = () => {
    setIsOpen(!isOpen);
  };

  return (
    <div className="select-none">
      <div
        className="flex items-center gap-2 p-2 hover:bg-ink/5 rounded-md cursor-pointer transition-all duration-200 group"
        onClick={toggleFolder}
      >
        <div className="text-ink/50 transition-transform duration-200">
          {isOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
        </div>
        <FolderIcon
          size={16}
          strokeWidth={1.75}
          className="text-yellow-400 group-hover:text-accent transition-colors duration-200"
        />
        <span className="text-ink/80 group-hover:text-accent transition-colors duration-200 text-sm">
          {name}
        </span>
      </div>

      <div className={`ml-4 overflow-hidden transition-all duration-300 ease-in-out ${
        isOpen ? 'max-h-96 opacity-100' : 'max-h-0 opacity-0'
      }`}>
        <div className="border-l border-ink/15 pl-4 py-1 space-y-1">
          {files.map((file, index) => (
            <File
              key={index}
              name={file.name}
              href={file.href}
              iconType={file.iconType}
              note={file.note}
              noteHref={file.noteHref}
            />
          ))}
        </div>
      </div>
    </div>
  );
};

export default SubFolder;
