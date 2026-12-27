'use client';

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
        className="flex items-center gap-2 p-2 hover:bg-blue-50 rounded-md cursor-pointer transition-all duration-200 group"
        onClick={toggleFolder}
      >
        <div className="transition-transform duration-200">
          {isOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
        </div>
        <FolderIcon
          size={16}
          className="text-yellow-400 group-hover:text-blue-600 transition-colors duration-200"
        />
        <span className="text-gray-700 group-hover:text-blue-700 transition-colors duration-200 text-sm">
          {name}
        </span>
      </div>

      <div className={`ml-4 overflow-hidden transition-all duration-300 ease-in-out ${
        isOpen ? 'max-h-96 opacity-100' : 'max-h-0 opacity-0'
      }`}>
        <div className="border-l-2 border-gray-200 pl-4 py-1 space-y-1">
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
