import React from 'react';
import {
  BookOpen,
  CalendarClock,
  CheckSquare,
  Compass,
  MessageSquareText,
} from 'lucide-react';
import { FolderColorId, FolderType } from '../types';
import { FOLDER_COLORS } from '../constants';

interface FolderIconProps {
  type: FolderType;
  color?: FolderColorId;
  size?: number;
  className?: string;
  withBadge?: boolean;
}

export const FolderIcon: React.FC<FolderIconProps> = ({
  type,
  color = 'stone',
  size = 15,
  className = '',
  withBadge = false,
}) => {
  const colorMeta = FOLDER_COLORS[color] || FOLDER_COLORS.stone;
  const strokeWidth = 1.75;

  const renderGlyph = () => {
    switch (type) {
      case 'paper-review':
        return <BookOpen size={size} strokeWidth={strokeWidth} />;
      case 'meeting-log':
        return <MessageSquareText size={size} strokeWidth={strokeWidth} />;
      case 'guides':
        return <Compass size={size} strokeWidth={strokeWidth} />;
      case 'deadlines':
        return <CalendarClock size={size} strokeWidth={strokeWidth} />;
      case 'todos':
        return <CheckSquare size={size} strokeWidth={strokeWidth} />;
    }
  };

  if (withBadge) {
    return (
      <span
        className={`inline-flex items-center justify-center rounded-md shrink-0 ${className}`}
        style={{
          backgroundColor: colorMeta.softBg,
          color: colorMeta.hex,
          border: `1px solid ${colorMeta.border}`,
          width: size + 12,
          height: size + 12,
        }}
      >
        {renderGlyph()}
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center justify-center shrink-0 ${className}`}
      style={{ color: colorMeta.hex }}
    >
      {renderGlyph()}
    </span>
  );
};
