import React, { useState } from 'react';
import Link from 'next/link';
import { Folder as FolderIcon, ChevronRight, ChevronDown, Link as LinkIcon } from 'lucide-react';

const apps = [
  { name: 'CapyPaste', href: 'https://capypaste.com' },
  { name: 'MatchaFilter', href: 'https://matchafilter.com' },
  { name: 'Color Cape', href: 'https://colorcape.app' },
];

const AppsFolder = () => {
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
        <div className="transition-transform duration-200 text-gray-500 group-hover:text-blue-600">
          {isOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
        </div>
        <FolderIcon
          size={16}
          className="text-yellow-400 group-hover:text-blue-600 transition-colors duration-200"
        />
        <span className="text-gray-700 group-hover:text-blue-700 transition-colors duration-200 text-sm">
          Apps
        </span>
      </div>

      <div className={`ml-6 overflow-hidden transition-all duration-300 ease-in-out ${
        isOpen ? 'max-h-96 opacity-100' : 'max-h-0 opacity-0'
      }`}>
        <div className="border-l-2 border-gray-200 pl-4 py-1 space-y-1">
          {apps.map((app, index) => (
            <Link
              key={index}
              href={app.href}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-2 p-2 hover:bg-blue-50 rounded-md cursor-pointer transition-all duration-200 group"
            >
              <span className="text-gray-500 group-hover:text-blue-600 transition-colors duration-200">
                <LinkIcon size={14} />
              </span>
              <span className="text-gray-700 group-hover:text-blue-700 transition-colors duration-200 text-sm">
                {app.name}
              </span>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
};

export default AppsFolder;
