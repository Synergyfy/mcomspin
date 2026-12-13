import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class PublicService {
  constructor(private prisma: PrismaService) {}

  async getBoroughs() {
    return this.prisma.borough.findMany({
      where: { isActive: true, deletedAt: null },
      include: { _count: { select: { highStreets: true } } },
      orderBy: { name: 'asc' },
    });
  }

  async getBorough(id: string) {
    const borough = await this.prisma.borough.findUnique({
      where: { id, deletedAt: null },
      include: {
        _count: { select: { highStreets: true } },
        highStreets: { where: { isActive: true }, select: { id: true, name: true, slug: true } },
      },
    });
    if (!borough) throw new NotFoundException('Borough not found');
    return borough;
  }

  async getHighStreets(boroughId?: string) {
    const where: any = { isActive: true, deletedAt: null };
    if (boroughId) where.boroughId = boroughId;
    return this.prisma.highStreet.findMany({
      where,
      include: { borough: { select: { id: true, name: true } }, _count: { select: { businessLocations: true } } },
      orderBy: { name: 'asc' },
    });
  }

  async getHighStreet(id: string) {
    const hs = await this.prisma.highStreet.findUnique({
      where: { id, deletedAt: null },
      include: {
        borough: { select: { id: true, name: true } },
        businessLocations: {
          where: { isActive: true, business: { isActive: true } },
          include: { business: { select: { id: true, name: true, slug: true, logoUrl: true, isOpen: true } } },
        },
      },
    });
    if (!hs) throw new NotFoundException('High street not found');
    return hs;
  }

  async getBusinesses(query: { search?: string; boroughId?: string; category?: string; page?: number; limit?: number }) {
    const { search, boroughId, category, page = 1, limit = 20 } = query;
    const where: any = { isActive: true, deletedAt: null };
    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { description: { contains: search, mode: 'insensitive' } },
      ];
    }
    if (boroughId) where.businessLocations = { some: { location: { boroughId } } };
    if (category) where.businessCategoryAssignments = { some: { category: { name: { equals: category, mode: 'insensitive' } } } };

    const [data, total] = await Promise.all([
      this.prisma.business.findMany({
        where,
        select: {
          id: true, name: true, slug: true, logoUrl: true, coverImageUrl: true,
          shortDescription: true, isOpen: true, contactEmail: true, contactPhone: true,
          _count: { select: { promotions: { where: { status: 'Active' } } } },
        },
        skip: (page - 1) * limit,
        take: limit,
        orderBy: [{ isOpen: 'desc' }, { name: 'asc' }],
      }),
      this.prisma.business.count({ where }),
    ]);
    return { data, meta: { total, page, limit, totalPages: Math.ceil(total / limit) } };
  }

  async getBusiness(id: string) {
    const business = await this.prisma.business.findUnique({
      where: { id, isActive: true, deletedAt: null },
      select: {
        id: true, name: true, slug: true, logoUrl: true, coverImageUrl: true,
        shortDescription: true, description: true, isOpen: true, contactEmail: true,
        contactPhone: true, websiteUrl: true, socialLinks: true,
        businessLocations: {
          where: { isActive: true },
          select: { id: true, name: true, addressLine1: true, addressLine2: true, city: true, postcode: true, latitude: true, longitude: true, isPrimary: true },
        },
        _count: { select: { promotions: true } },
      },
    });
    if (!business) throw new NotFoundException('Business not found');
    return business;
  }

  async getPromotions(query: { page?: number; limit?: number; type?: string; boroughId?: string }) {
    const { page = 1, limit = 20, type, boroughId } = query;
    const where: any = { status: 'Active', deletedAt: null };
    if (type) where.type = type;
    if (boroughId) where.business = { businessLocations: { some: { location: { boroughId } } } };

    const [data, total] = await Promise.all([
      this.prisma.promotion.findMany({
        where,
        include: { business: { select: { id: true, name: true, slug: true, logoUrl: true } } },
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.promotion.count({ where }),
    ]);
    return { data, meta: { total, page, limit, totalPages: Math.ceil(total / limit) } };
  }

  async getPromotionsNearby(latitude: number, longitude: number, radius = 5) {
    const locations = await this.prisma.businessLocation.findMany({
      where: {
        isActive: true,
        latitude: { not: null },
        longitude: { not: null },
        business: { isActive: true, deletedAt: null, promotions: { some: { status: 'Active' } } },
      },
      include: {
        business: {
          select: { id: true, name: true, slug: true, logoUrl: true },
          include: { promotions: { where: { status: 'Active' }, take: 5 } },
        },
      },
    });

    const earthRadiusKm = 6371;
    const latRad = (latitude * Math.PI) / 180;
    const lonRad = (longitude * Math.PI) / 180;

    const withDistance = locations
      .map((loc) => {
        const locLatRad = (loc.latitude! * Math.PI) / 180;
        const locLonRad = (loc.longitude! * Math.PI) / 180;
        const a = Math.sin((locLatRad - latRad) / 2) ** 2 +
          Math.cos(latRad) * Math.cos(locLatRad) * Math.sin((locLonRad - lonRad) / 2) ** 2;
        const distance = earthRadiusKm * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
        return { ...loc, distance: Math.round(distance * 100) / 100 };
      })
      .filter((loc) => loc.distance <= radius)
      .sort((a, b) => a.distance - b.distance);

    return withDistance.map((loc) => ({
      business: loc.business,
      distance: loc.distance,
      promotions: loc.business.promotions,
    }));
  }

  async getEvents(query: { page?: number; limit?: number; type?: string }) {
    const { page = 1, limit = 20, type } = query;
    const where: any = { status: 'Published', startDate: { gte: new Date() }, deletedAt: null };
    if (type) where.type = type;

    const [data, total] = await Promise.all([
      this.prisma.event.findMany({
        where,
        include: { _count: { select: { registrations: true } }, location: true },
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { startDate: 'asc' },
      }),
      this.prisma.event.count({ where }),
    ]);
    return { data, meta: { total, page, limit, totalPages: Math.ceil(total / limit) } };
  }

  async getEvent(id: string) {
    const event = await this.prisma.event.findUnique({
      where: { id, deletedAt: null },
      include: { _count: { select: { registrations: true } }, location: true },
    });
    if (!event) throw new NotFoundException('Event not found');
    return event;
  }

  async getEventsNearby(latitude: number, longitude: number, radius = 5) {
    const events = await this.prisma.event.findMany({
      where: {
        status: 'Published',
        startDate: { gte: new Date() },
        deletedAt: null,
        location: { latitude: { not: null }, longitude: { not: null } },
      },
      include: { location: true, _count: { select: { registrations: true } } },
      orderBy: { startDate: 'asc' },
    });

    const earthRadiusKm = 6371;
    const latRad = (latitude * Math.PI) / 180;
    const lonRad = (longitude * Math.PI) / 180;

    return events
      .filter((e) => e.location?.latitude && e.location?.longitude)
      .map((e) => {
        const locLatRad = (e.location!.latitude! * Math.PI) / 180;
        const locLonRad = (e.location!.longitude! * Math.PI) / 180;
        const a = Math.sin((locLatRad - latRad) / 2) ** 2 +
          Math.cos(latRad) * Math.cos(locLatRad) * Math.sin((locLonRad - lonRad) / 2) ** 2;
        const distance = earthRadiusKm * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
        return { ...e, distance: Math.round(distance * 100) / 100 };
      })
      .filter((e) => e.distance <= radius)
      .sort((a, b) => a.distance - b.distance);
  }

  async getRewards(query: { page?: number; limit?: number }) {
    const { page = 1, limit = 20 } = query;
    const where: any = { isActive: true, deletedAt: null };
    const [data, total] = await Promise.all([
      this.prisma.reward.findMany({
        where,
        include: {
          _count: { select: { redemptions: true } },
          inventories: { include: { business: { select: { id: true, name: true, logoUrl: true } } }, take: 3 },
        },
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.reward.count({ where }),
    ]);
    return { data, meta: { total, page, limit, totalPages: Math.ceil(total / limit) } };
  }

  async getGameBySlug(slug: string, businessId?: string) {
    const now = new Date();
    const game = await this.prisma.game.findFirst({
      where: {
        slug,
        status: 'Active',
        isActive: true,
        deletedAt: null,
        AND: [
          { OR: [{ startAt: null }, { startAt: { lte: now } }] },
          { OR: [{ endAt: null }, { endAt: { gte: now } }] },
        ],
      },
      include: {
        locationRule: true,
        boxes: { orderBy: { order: 'asc' }, include: { reward: true } },
        configs: {
          where: { isActive: true },
          orderBy: { createdAt: 'desc' },
          take: 1,
          select: { config: true },
        },
        businessParticipations: {
          where: { status: 'Active', business: { isActive: true, deletedAt: null } },
          include: {
            business: {
              select: {
                id: true,
                name: true,
                businessLocations: {
                  where: { isActive: true, deletedAt: null },
                  select: { city: true },
                },
                locations: {
                  where: { deletedAt: null },
                  select: { city: true },
                },
              },
            },
          },
        },
      },
    });
    if (!game) throw new NotFoundException('Game not found or unavailable');

    const eligibleParticipations = game.ledBy === 'Business'
      ? game.businessParticipations.filter(({ businessId, business }) =>
          (game.businessTargetScope !== 'Specific' || businessId === game.targetBusinessId) &&
          this.hasEligibleBusinessLocation(this.getBusinessCities(business), game.locationRule),
        )
      : [];
    const participation = businessId
      ? eligibleParticipations.find((candidate) => candidate.businessId === businessId)
      : undefined;
    if (businessId && !participation) {
      throw new NotFoundException('This business is not eligible for the game');
    }

    return {
      id: game.id,
      slug: game.slug,
      name: game.name,
      description: game.description,
      type: game.type,
      ledBy: game.ledBy,
      imageUrl: game.imageUrl,
      visualConfig: game.visualConfig,
      businesses: eligibleParticipations.map(({ business }) => ({
        id: business.id,
        name: business.name,
        cities: this.getBusinessCities(business),
      })),
      boxes: this.getPublicGameBoxes(game),
    };
  }

  async getActiveGames() {
    const now = new Date();
    const games = await this.prisma.game.findMany({
      where: {
        status: 'Active',
        isActive: true,
        deletedAt: null,
        AND: [
          { OR: [{ startAt: null }, { startAt: { lte: now } }] },
          { OR: [{ endAt: null }, { endAt: { gte: now } }] },
        ],
      },
      orderBy: { createdAt: 'desc' },
      include: {
        locationRule: true,
        boxes: { orderBy: { order: 'asc' }, select: { id: true, order: true } },
        configs: {
          where: { isActive: true },
          orderBy: { createdAt: 'desc' },
          take: 1,
          select: { config: true },
        },
        businessParticipations: {
          where: { status: 'Active', business: { isActive: true, deletedAt: null } },
          include: {
            business: {
              select: {
                id: true,
                name: true,
                businessLocations: {
                  where: { isActive: true, deletedAt: null },
                  select: { city: true },
                },
                locations: {
                  where: { deletedAt: null },
                  select: { city: true },
                },
              },
            },
          },
        },
      },
    });

    return games.flatMap((game) => {
      const eligibleParticipations = game.ledBy === 'Business'
        ? game.businessParticipations.filter(({ businessId, business }) =>
            (game.businessTargetScope !== 'Specific' || businessId === game.targetBusinessId) &&
            this.hasEligibleBusinessLocation(this.getBusinessCities(business), game.locationRule),
          )
        : [];
      if (game.ledBy === 'Business' && eligibleParticipations.length === 0) return [];

      const boxes = this.getPublicGameBoxes(game);
      if (boxes.length === 0) return [];

      return [{
        id: game.id,
        slug: game.slug,
        name: game.name,
        description: game.description,
        type: game.type,
        ledBy: game.ledBy,
        imageUrl: game.imageUrl,
        visualConfig: game.visualConfig,
        boxCount: boxes.length,
        boxes,
        businesses: eligibleParticipations.map(({ business }) => ({
          id: business.id,
          name: business.name,
          cities: this.getBusinessCities(business),
        })),
      }];
    });
  }

  private hasEligibleBusinessLocation(
    locations: string[],
    locationRule: { scope: string; cities: string[] } | null,
  ) {
    const cities = new Set(locations.map((city) => city.trim().toLocaleLowerCase()));
    if (locationRule?.scope !== 'Cities') return true;
    if (cities.size === 0) return false;

    const eligibleCities = new Set(locationRule.cities.map((city) => city.trim().toLocaleLowerCase()));
    return [...cities].some((city) => eligibleCities.has(city));
  }

  private getBusinessCities(business: {
    businessLocations?: Array<{ city: string }> | null;
    locations?: Array<{ city: string }> | null;
  }) {
    return [...(business.businessLocations ?? []), ...(business.locations ?? [])]
      .map(({ city }) => city)
      .filter(Boolean);
  }

  private getPublicGameBoxes(game: {
    boxes: Array<{ id: string; order: number }>;
    configs?: Array<{ config: unknown }>;
  }) {
    const legacyConfig = game.configs?.[0]?.config;
    const legacyConfigRecord = legacyConfig && typeof legacyConfig === 'object' && !Array.isArray(legacyConfig)
      ? legacyConfig
      : null;
    const legacyBoxes = legacyConfigRecord && 'boxes' in legacyConfigRecord
      ? Reflect.get(legacyConfigRecord, 'boxes')
      : undefined;
    const legacyBoxCount = Array.isArray(legacyConfig)
      ? legacyConfig.length
      : legacyConfigRecord
        ? Array.isArray(legacyBoxes)
          ? legacyBoxes.length
          : legacyBoxes === undefined
            ? 8
            : 0
        : 0;

    return game.boxes.length > 0
      ? game.boxes.map((box, index) => ({
          id: box.id,
          order: box.order,
          label: `Box ${index + 1}`,
        }))
      : Array.from({ length: legacyBoxCount }, (_, index) => ({
          id: `config-box-${index}`,
          order: index,
          label: `Box ${index + 1}`,
        }));
  }

  async getLeaderboard(limit = 20) {
    const topSessions = await this.prisma.gameSession.groupBy({
      by: ['customerId'],
      _count: { id: true },
      _sum: { score: true },
      orderBy: { _sum: { score: 'desc' } },
      take: limit,
    });
    const customerIds = topSessions.map((s) => s.customerId);
    const customers = await this.prisma.user.findMany({
      where: { id: { in: customerIds } },
      select: { id: true, firstName: true, lastName: true, avatarUrl: true },
    });
    const customerMap = new Map(customers.map((c) => [c.id, c]));
    return topSessions.map((s) => ({
      customer: customerMap.get(s.customerId) || null,
      gamesPlayed: s._count.id,
      totalScore: s._sum.score || 0,
    }));
  }

  async getPlayContext(code: string, customerId?: string) {
    const qlink = await this.prisma.qLink.findFirst({
      where: { code, isActive: true, deletedAt: null },
      include: { business: { select: { id: true, name: true, slug: true, logoUrl: true } } },
    });
    if (!qlink) throw new NotFoundException('QR code not found');
    if (customerId) {
      const existing = await this.prisma.interestSignal.findFirst({
        where: { customerId, businessId: qlink.businessId, signalType: 'link' },
        select: { id: true },
      });
      if (!existing) {
        await this.prisma.interestSignal.create({
          data: { customerId, businessId: qlink.businessId, signalType: 'link', metadata: { qlinkId: qlink.id, code: qlink.code } },
        });
      }
    }
    return {
      qrCodeId: qlink.id,
      code: qlink.code,
      businessId: qlink.businessId,
      business: qlink.business,
      targetId: qlink.targetId,
      targetUrl: qlink.targetUrl,
      type: qlink.type,
    };
  }
}
