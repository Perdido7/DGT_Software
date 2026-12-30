import { autoscaling } from './autoscaling';
import { cacheAside } from './cache-aside';
import { circuitBreaker } from './circuit-breaker';
import { eventDriven } from './event-driven';
import { gatewayRouting } from './gateway-routing';

export const scenarios = [eventDriven, circuitBreaker, cacheAside, autoscaling, gatewayRouting];
export type ScenarioId = 'event-driven' | 'circuit-breaker' | 'cache-aside' | 'autoscaling' | 'gateway-routing';
