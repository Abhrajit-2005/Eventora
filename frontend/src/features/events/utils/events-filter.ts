import type {
    EventSearchFilters,
} from '../../../types/event';

import {
    rupeesToPaise,
} from '../../../utils/currency';

export interface EventFilterValues {
    name: string;
    venue: string;
    category: string;
    startDate: string;
    endDate: string;
    minPrice: string;
    maxPrice: string;
}

export const initialFilterValues: EventFilterValues = {
    name: '',
    venue: '',
    category: '',
    startDate: '',
    endDate: '',
    minPrice: '',
    maxPrice: '',
};

export function buildEventFilters(
    values: EventFilterValues,
): EventSearchFilters {
    const filters: EventSearchFilters = {};

    const name = values.name.trim();
    const venue = values.venue.trim();
    const category = values.category.trim();

    if (name) {
        filters.name = name;
    }

    if (venue) {
        filters.venue = venue;
    }

    if (category) {
        filters.category = category;
    }

    if (
        values.startDate &&
        values.endDate &&
        values.startDate > values.endDate
    ) {
        throw new Error(
            'The start date cannot be after the end date.',
        );
    }

    if (values.startDate) {
        filters.startDate = values.startDate;
    }

    if (values.endDate) {
        filters.endDate = values.endDate;
    }

    if (values.minPrice.trim()) {
        filters.minPricePaise =
            rupeesToPaise(values.minPrice);
    }

    if (values.maxPrice.trim()) {
        filters.maxPricePaise =
            rupeesToPaise(values.maxPrice);
    }

    if (
        filters.minPricePaise !== undefined &&
        filters.maxPricePaise !== undefined &&
        filters.minPricePaise > filters.maxPricePaise
    ) {
        throw new Error(
            'The minimum price cannot exceed the maximum price.',
        );
    }

    return filters;
}