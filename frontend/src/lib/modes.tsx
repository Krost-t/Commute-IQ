import {
  Bike,
  BusFront,
  Car,
  Footprints,
  Plane,
  TramFront,
  Users,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import type { Dimension, TransportMode } from '../types';

export const MODE_LABEL: Record<TransportMode, string> = {
  transit: 'Public transit',
  car: 'Car',
  ev: 'Electric vehicle',
  walking: 'Walking',
  cycling: 'Cycling',
  shared_bike: 'Shared bike',
  shared_scooter: 'Shared scooter',
  carpool: 'Carpool',
  flight: 'Flight',
};

export const MODE_ICON: Record<TransportMode, LucideIcon> = {
  transit: TramFront,
  car: Car,
  ev: Zap,
  walking: Footprints,
  cycling: Bike,
  shared_bike: Bike,
  shared_scooter: BusFront,
  carpool: Users,
  flight: Plane,
};

export const DIMENSION_LABEL: Record<Dimension, string> = {
  crowdedness: 'Crowdedness',
  weather: 'Weather',
  accessibility: 'Accessibility',
  safety: 'Safety',
  reliability: 'Reliability',
  cost: 'Cost',
  eco: 'Eco',
  comfort: 'Comfort',
};
