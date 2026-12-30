/**
 * ArchCRM's icons: one line-drawn set (Lucide), used by every screen through this file, so the set can be changed in one place.
 * Each takes the same props the screens already passed: label (read out; empty when the icon sits beside its words), color and size.
 */
import {
  ArrowDown,
  ArrowDownWideNarrow,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ArrowUpNarrowWide,
  Banknote,
  Bell,
  BookMarked,
  Building2,
  Calendar,
  CalendarPlus,
  Camera,
  ChartColumn,
  ChartGantt,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ChevronsLeft,
  ChevronsRight,
  ChevronsUp,
  CircleAlert,
  CircleCheck,
  CircleDot,
  CircleHelp,
  CirclePause,
  CircleUser,
  Clipboard,
  Clock,
  Columns3,
  Component,
  Copy,
  Download,
  Ellipsis,
  Equal,
  ExternalLink,
  Eye,
  EyeOff,
  File,
  FileText,
  Flag,
  Focus,
  Folder,
  Gauge,
  Globe,
  GripVertical,
  History,
  House,
  Image,
  IndianRupee,
  Info,
  Lightbulb,
  Link,
  List,
  ListChecks,
  ListFilter,
  Lock,
  LogOut,
  Mail,
  Map,
  MapPin,
  Megaphone,
  Menu,
  MessageSquare,
  Minus,
  Package,
  PanelRight,
  Paperclip,
  Pencil,
  Phone,
  Plus,
  Printer,
  RefreshCw,
  Scale,
  Search,
  Send,
  Settings,
  Share2,
  Smartphone,
  SquareCheck,
  Star,
  Tag,
  Trash2,
  TriangleAlert,
  Undo2,
  Upload,
  User,
  UserPlus,
  UserX,
  Users,
  UserSearch,
  MessagesSquare,
  AlarmClock,
  CalendarClock,
  X,
  type LucideIcon,
  Mic,
  Video,
} from 'lucide-react';

export interface NewCoreIconProps {
  label: string;
  color?: string;
  size?: 'small' | 'medium';
  spacing?: string;
  testId?: string;
}

function make(Shape: LucideIcon, filled = false) {
  return function Icon({ label, color, size, testId }: NewCoreIconProps) {
    const px = size === 'small' ? 14 : 16;
    return <Shape className="icon" width={px} height={px} strokeWidth={1.8} color={color ?? 'currentColor'} fill={filled ? 'currentColor' : 'none'} role={label ? 'img' : undefined} aria-label={label || undefined} aria-hidden={label ? undefined : true} data-testid={testId} />;
  };
}

export const AddIcon = make(Plus);
export const ArrowDownIcon = make(ArrowDown);
export const ArrowLeftIcon = make(ArrowLeft);
export const ArrowRightIcon = make(ArrowRight);
export const ArrowUpIcon = make(ArrowUp);
export const AttachmentIcon = make(Paperclip);
export const BoardIcon = make(Columns3);
export const BookWithBookmarkIcon = make(BookMarked);
export const CalendarIcon = make(Calendar);
export const CalendarPlusIcon = make(CalendarPlus);
export const CashIcon = make(Banknote);
export const ChartBarIcon = make(ChartColumn);
export const CheckCircleIcon = make(CircleCheck);
export const CheckMarkIcon = make(Check);
export const CheckboxCheckedIcon = make(SquareCheck);
export const ChevronDoubleLeftIcon = make(ChevronsLeft);
export const ChevronDoubleRightIcon = make(ChevronsRight);
export const ChevronDownIcon = make(ChevronDown);
export const ChevronLeftIcon = make(ChevronLeft);
export const ChevronRightIcon = make(ChevronRight);
export const ChevronUpIcon = make(ChevronUp);
export const ClipboardIcon = make(Clipboard);
export const ClockIcon = make(Clock);
export const CloseIcon = make(X);
export const CommentIcon = make(MessageSquare);
export const ComponentIcon = make(Component);
export const CopyIcon = make(Copy);
export const CrossIcon = make(X);
export const DeleteIcon = make(Trash2);
export const DeviceMobileIcon = make(Smartphone);
export const DownloadIcon = make(Download);
export const DragHandleVerticalIcon = make(GripVertical);
export const EditIcon = make(Pencil);
export const EmailIcon = make(Mail);
export const EyeOpenIcon = make(Eye);
export const EyeOpenStrikethroughIcon = make(EyeOff);
export const FieldRadioGroupIcon = make(CircleDot);
export const FileIcon = make(FileText);
export const FilterIcon = make(ListFilter);
export const FlagIcon = make(Flag);
export const FocusAreaIcon = make(Focus);
export const FolderClosedIcon = make(Folder);
export const GlobeIcon = make(Globe);
export const HomeIcon = make(House);
export const ImageIcon = make(Image);
export const InformationCircleIcon = make(Info);
export const LayoutTwoColumnsSidebarRightIcon = make(PanelRight);
export const LightbulbIcon = make(Lightbulb);
export const LinkIcon = make(Link);
export const LinkExternalIcon = make(ExternalLink);
export const ListBulletedIcon = make(List);
export const ListChecklistIcon = make(ListChecks);
export const LocationIcon = make(MapPin);
export const LockLockedIcon = make(Lock);
export const LogOutIcon = make(LogOut);
export const MegaphoneIcon = make(Megaphone);
export const MenuIcon = make(Menu);
export const MinusIcon = make(Minus);
export const NotificationIcon = make(Bell);
export const OfficeBuildingIcon = make(Building2);
export const PageIcon = make(File);
export const PeopleGroupIcon = make(Users);
export const PersonIcon = make(User);
export const PersonAddIcon = make(UserPlus);
export const PersonAvatarIcon = make(CircleUser);
/** Solid, as the phone app draws it. */
export const PhoneIcon = make(Phone, true);
export const PriorityHighIcon = make(ChevronUp);
export const PriorityHighestIcon = make(ChevronsUp);
export const PriorityLowIcon = make(ChevronDown);
export const PriorityMediumIcon = make(Equal);
export const QuestionCircleIcon = make(CircleHelp);
export const RefreshIcon = make(RefreshCw);
export const ScalesIcon = make(Scale);
export const ScorecardIcon = make(Gauge);
export const SearchIcon = make(Search);
export const SettingsIcon = make(Settings);
export const ShareIcon = make(Share2);
export const ShowMoreHorizontalIcon = make(Ellipsis);
// One "more" mark everywhere: three dots in a row.
export const ShowMoreVerticalIcon = make(Ellipsis);
export const SortAscendingIcon = make(ArrowUpNarrowWide);
export const SortDescendingIcon = make(ArrowDownWideNarrow);
export const StarStarredIcon = make(Star, true);
export const StarUnstarredIcon = make(Star);
export const StatusErrorIcon = make(CircleAlert);
export const StatusInformationIcon = make(Info);
export const StatusSuccessIcon = make(CircleCheck);
export const StatusWarningIcon = make(TriangleAlert);
export const TagIcon = make(Tag);
export const TaskIcon = make(SquareCheck);
export const TimelineIcon = make(ChartGantt);
export const UndoIcon = make(Undo2);
export const WarningIcon = make(TriangleAlert);
export const BoxIcon = make(Package);
export const CameraIcon = make(Camera);
/** A lead: someone being looked into, as against a contact. */
export const UserFocusIcon = make(UserSearch);
export const DiscussionIcon = make(MessagesSquare);
export const ReminderIcon = make(AlarmClock);
export const MeetingIcon = make(CalendarClock);
export const VideoIcon = make(Video);
export const MicIcon = make(Mic);
export const HistoryIcon = make(History);
export const MapIcon = make(Map);
export const PauseIcon = make(CirclePause);
export const PrintIcon = make(Printer);
export const RupeeIcon = make(IndianRupee);
export const SendIcon = make(Send);
export const UploadIcon = make(Upload);
export const UserXIcon = make(UserX);
/** WhatsApp's own logo, in its own green, so the button is known at a glance. */
export function WhatsappIcon({ label, size, testId }: NewCoreIconProps) {
  const px = size === 'small' ? 14 : 18;
  return (
    <svg className="icon icon-whatsapp" width={px} height={px} viewBox="0 0 24 24" fill="currentColor" role={label ? 'img' : undefined} aria-label={label || undefined} aria-hidden={label ? undefined : true} data-testid={testId}>
      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z" />
    </svg>
  );
}

/** Instagram's camera, in its own pink. */
export function InstagramIcon({ label, size, testId }: NewCoreIconProps) {
  const px = size === 'small' ? 14 : 18;
  return (
    <svg className="icon icon-instagram" width={px} height={px} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" role={label ? 'img' : undefined} aria-label={label || undefined} aria-hidden={label ? undefined : true} data-testid={testId}>
      <rect x="2.2" y="2.2" width="19.6" height="19.6" rx="5.6" />
      <circle cx="12" cy="12" r="4.6" />
      <circle cx="17.6" cy="6.4" r="1.3" fill="currentColor" stroke="none" />
    </svg>
  );
}

/** Messenger's bubble with its bolt, in its own blue. */
export function MessengerIcon({ label, size, testId }: NewCoreIconProps) {
  const px = size === 'small' ? 14 : 18;
  return (
    <svg className="icon icon-messenger" width={px} height={px} viewBox="0 0 24 24" fill="currentColor" fillRule="evenodd" role={label ? 'img' : undefined} aria-label={label || undefined} aria-hidden={label ? undefined : true} data-testid={testId}>
      <path d="M12 0C5.24 0 0 4.95 0 11.64c0 3.5 1.43 6.52 3.77 8.61.2.18.32.43.32.69l.07 2.13c.02.68.72 1.12 1.34.85l2.38-1.05c.2-.09.43-.1.64-.05 1.09.3 2.26.46 3.48.46 6.76 0 12-4.95 12-11.64S18.76 0 12 0ZM4.8 15.04l3.52-5.59a1.8 1.8 0 0 1 2.6-.48l2.8 2.1c.26.2.61.2.87 0l3.78-2.87c.5-.38 1.17.22.83.76l-3.52 5.59a1.8 1.8 0 0 1-2.6.48l-2.8-2.1a.72.72 0 0 0-.87 0l-3.78 2.87c-.5.38-1.17-.22-.83-.76Z" />
    </svg>
  );
}
