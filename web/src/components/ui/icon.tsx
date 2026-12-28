import { PlusCircleOutlined } from "@ant-design/icons";
import {
  LayoutDashboard,
  FileText,
  ContactRound,
  Users,
  Building2,
  BookOpen,
  ShieldCheck,
  HeartPulse,
  Pill,
  FlaskConical,
  Settings,
  LogOut,
  Search,
  Bell,
  Menu,
  ChevronRight,
  ArrowRight,
  Check,
  Clock,
  TriangleAlert,
  Plus,
  Calendar,
  ClipboardList,
  ChartColumn,
  X,
  User,
  Lock,
  Mail,
  RefreshCw,
  Eye,
  EyeOff,
  LogIn,
  Hospital,
  Network,
  PanelsTopLeft,
  Phone,
  MapPin,
  Pencil,
  Trash2,
} from "lucide-react";

const icons = {
  dashboard: LayoutDashboard,
  records: FileText,
  patient: ContactRound,
  users: Users,
  facility: Building2,
  template: BookOpen,
  shield: ShieldCheck,
  activity: HeartPulse,
  prescription: Pill,
  lab: FlaskConical,
  settings: Settings,
  logout: LogOut,
  search: Search,
  bell: Bell,
  menu: Menu,
  chevron: ChevronRight,
  arrow: ArrowRight,
  check: Check,
  clock: Clock,
  alert: TriangleAlert,
  plus: Plus,
  calendar: Calendar,
  clipboard: ClipboardList,
  chart: ChartColumn,
  mark: PlusCircleOutlined,
  close: X,
  user: User,
  lock: Lock,
  mail: Mail,
  refresh: RefreshCw,
  eye: Eye,
  eyeOff: EyeOff,
  login: LogIn,
  hospital: Hospital,
  department: Network,
  room: PanelsTopLeft,
  phone: Phone,
  pin: MapPin,
  edit: Pencil,
  trash: Trash2,
};

export type IconName = keyof typeof icons;

export function Icon({
  name,
  size = 20,
  className,
}: {
  name: IconName;
  size?: number;
  className?: string;
}) {
  if (name === "mark") {
    return (
      <PlusCircleOutlined
        className={className}
        aria-hidden="true"
        style={{ fontSize: size, width: size, height: size, display: "inline-flex",
          alignItems: "center", justifyContent: "center", flexShrink: 0 }}
      />
    );
  }
  const Component = icons[name];
  return (
    <span className={className ? `ui-icon ${className}` : "ui-icon"} aria-hidden="true"
      style={{ fontSize: size, width: size, height: size }}>
      <Component size="1em" strokeWidth={1.75} />
    </span>
  );
}
