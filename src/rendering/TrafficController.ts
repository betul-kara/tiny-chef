export type TrafficAxis = 'col' | 'row';

export interface TrafficVehicleState {
  readonly id: string;
  readonly axis: TrafficAxis;
  readonly dir: 1 | -1;
  readonly laneOffset: number;
  readonly spriteId: string;
  readonly colorVariant?: string;
  readonly flipX: boolean;
  readonly fallbackBodyColor: string;
  readonly fallbackRoofColor: string;
  readonly maxSpeed: number;
  readonly seed: number;
  pos: number;
  speed: number;
  wheelAngle: number;
  isBraking: boolean;
}

const INTERSECTION_MIN = -4.95;
const INTERSECTION_MAX = -0.85;
const STOP_POS_FORWARD = -6.05;
const STOP_POS_BACKWARD = 0.25;
const CAR_CLEARANCE = 3.2;

/**
 * Stateful 4-lane isometric traffic controller preventing cross-street & same-lane
 * vehicle collisions while driving wheel rotation and brake-light states.
 */
export class TrafficController {
  private readonly vehicles: TrafficVehicleState[];
  private lastTimeSec = -1;

  constructor() {
    this.vehicles = [
      // Top-Right street (+col toward lower-right): Pink front-view
      {
        id: 'car_tr_in',
        axis: 'col',
        dir: 1,
        laneOffset: -3.55,
        spriteId: 'ext_car_pink',
        flipX: false,
        fallbackBodyColor: '#f472b6',
        fallbackRoofColor: '#fce7f3',
        maxSpeed: 1.55,
        seed: 0.2,
        pos: -6.2,
        speed: 1.55,
        wheelAngle: 0,
        isBraking: false,
      },
      // Top-Right street (-col toward upper-left): Sky-blue rear-view
      {
        id: 'car_tr_out',
        axis: 'col',
        dir: -1,
        laneOffset: -2.25,
        spriteId: 'ext_car_blue_back',
        flipX: false,
        fallbackBodyColor: '#38bdf8',
        fallbackRoofColor: '#e0f2fe',
        maxSpeed: 1.35,
        seed: 1.7,
        pos: 6.8,
        speed: 1.35,
        wheelAngle: 0,
        isBraking: false,
      },
      // Top-Left street (+row toward lower-left): Butter-yellow front-view
      {
        id: 'car_tl_in',
        axis: 'row',
        dir: 1,
        laneOffset: -2.25,
        spriteId: 'ext_car_blue',
        colorVariant: 'butter_yellow',
        flipX: true,
        fallbackBodyColor: '#fbbf24',
        fallbackRoofColor: '#fef3c7',
        maxSpeed: 1.45,
        seed: 3.1,
        pos: -8.5,
        speed: 1.45,
        wheelAngle: 0,
        isBraking: false,
      },
      // Top-Left street (-row toward upper-right): Pink rear-view
      {
        id: 'car_tl_out',
        axis: 'row',
        dir: -1,
        laneOffset: -3.55,
        spriteId: 'ext_car_pink_back',
        flipX: true,
        fallbackBodyColor: '#f472b6',
        fallbackRoofColor: '#fce7f3',
        maxSpeed: 1.28,
        seed: 4.9,
        pos: 5.5,
        speed: 1.28,
        wheelAngle: 0,
        isBraking: false,
      },
    ];
  }

  public update(timeSec: number, cols: number, rows: number): readonly TrafficVehicleState[] {
    if (this.lastTimeSec < 0) {
      this.lastTimeSec = timeSec;
      return this.vehicles;
    }

    const rawDt = timeSec - this.lastTimeSec;
    this.lastTimeSec = timeSec;
    const dt = Math.min(0.05, Math.max(0, rawDt));
    if (dt === 0) return this.vehicles;

    const colOccupied = this.isAxisInsideIntersection('col');
    const rowOccupied = this.isAxisInsideIntersection('row');
    // Alternate intersection priority every 5.5s when both axes wait simultaneously
    const colRightOfWay = Math.floor(timeSec / 5.5) % 2 === 0;

    for (const car of this.vehicles) {
      const crossOccupied = car.axis === 'col' ? rowOccupied : colOccupied;
      const ourPriority = car.axis === 'col' ? colRightOfWay : !colRightOfWay;
      const shouldYieldCross =
        crossOccupied || (!ourPriority && this.isOtherAxisApproaching(car.axis));

      const distToStop =
        car.dir === 1 ? STOP_POS_FORWARD - car.pos : car.pos - STOP_POS_BACKWARD;
      const approachingIntersection = distToStop >= -0.35 && distToStop <= 1.85;
      const blockedByAhead = this.hasVehicleAheadInSameLane(car);

      const mustBrake = (approachingIntersection && shouldYieldCross) || blockedByAhead;
      car.isBraking = mustBrake && (distToStop <= 1.65 || blockedByAhead);

      if (mustBrake) {
        car.speed = Math.max(0, car.speed - 4.2 * dt);
        if (approachingIntersection && distToStop <= 0.12 && distToStop >= -0.25) {
          car.speed = 0;
        }
      } else {
        car.speed = Math.min(car.maxSpeed, car.speed + 2.6 * dt);
      }

      car.pos += car.dir * car.speed * dt;
      car.wheelAngle += car.speed * dt * 6.8;

      const minBound = -8.5;
      const maxBound = (car.axis === 'col' ? cols : rows) + 8.5;
      if (car.dir === 1 && car.pos > maxBound) {
        car.pos = minBound;
      } else if (car.dir === -1 && car.pos < minBound) {
        car.pos = maxBound;
      }
    }

    return this.vehicles;
  }

  private isAxisInsideIntersection(axis: TrafficAxis): boolean {
    return this.vehicles.some(
      (v) => v.axis === axis && v.pos >= INTERSECTION_MIN - 0.3 && v.pos <= INTERSECTION_MAX + 0.3,
    );
  }

  private isOtherAxisApproaching(myAxis: TrafficAxis): boolean {
    const other: TrafficAxis = myAxis === 'col' ? 'row' : 'col';
    return this.vehicles.some((v) => {
      if (v.axis !== other) return false;
      const dist = v.dir === 1 ? STOP_POS_FORWARD - v.pos : v.pos - STOP_POS_BACKWARD;
      return dist >= -0.4 && dist <= 1.9;
    });
  }

  private hasVehicleAheadInSameLane(car: TrafficVehicleState): boolean {
    return this.vehicles.some((other) => {
      if (other.id === car.id || other.axis !== car.axis || other.dir !== car.dir) return false;
      const aheadDist = car.dir === 1 ? other.pos - car.pos : car.pos - other.pos;
      return aheadDist > 0 && aheadDist < CAR_CLEARANCE;
    });
  }
}
