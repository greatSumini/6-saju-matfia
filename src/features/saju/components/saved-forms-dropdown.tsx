'use client';

import { useState, useEffect } from 'react';
import { getFormHistory, deleteFormData, toFormData, type SavedFormData } from '../lib/form-storage';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Button } from '@/components/ui/button';
import { Clock, Trash2, ChevronDown } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { ko } from 'date-fns/locale';
import type { SajuAnalysisFormData } from '../lib/dto';

interface SavedFormsDropdownProps {
  onSelect: (data: SajuAnalysisFormData) => void;
  disabled?: boolean;
}

export function SavedFormsDropdown({ onSelect, disabled }: SavedFormsDropdownProps) {
  const [history, setHistory] = useState<SavedFormData[]>([]);
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setHistory(getFormHistory());
    }
  }, [isOpen]);

  const handleSelect = (saved: SavedFormData) => {
    onSelect(toFormData(saved));
    setIsOpen(false);
  };

  const handleDelete = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    deleteFormData(id);
    setHistory(getFormHistory());
  };

  if (history.length === 0 && !isOpen) {
    return null;
  }

  return (
    <DropdownMenu open={isOpen} onOpenChange={setIsOpen}>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          disabled={disabled}
          className="gap-2"
        >
          <Clock className="h-4 w-4" />
          이전 입력 불러오기
          <ChevronDown className="h-4 w-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-80">
        <DropdownMenuLabel>최근 입력 기록</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {history.length === 0 ? (
          <div className="py-6 text-center text-sm text-muted-foreground">
            저장된 기록이 없습니다
          </div>
        ) : (
          history.map((saved) => (
            <DropdownMenuItem
              key={saved.id}
              onClick={() => handleSelect(saved)}
              className="flex items-start justify-between gap-2 cursor-pointer"
            >
              <div className="flex-1 min-w-0">
                <div className="font-medium truncate">
                  {saved.name} ({saved.gender === 'male' ? '남성' : '여성'})
                </div>
                <div className="text-xs text-muted-foreground">
                  {saved.birthDate}
                  {saved.birthTime && ` ${saved.birthTime}`}
                  {saved.isTimeUnknown && ' (시간 모름)'}
                </div>
                <div className="text-xs text-muted-foreground">
                  {formatDistanceToNow(new Date(saved.savedAt), {
                    addSuffix: true,
                    locale: ko,
                  })}
                </div>
              </div>
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 flex-shrink-0"
                onClick={(e) => handleDelete(e, saved.id)}
              >
                <Trash2 className="h-4 w-4 text-destructive" />
              </Button>
            </DropdownMenuItem>
          ))
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
