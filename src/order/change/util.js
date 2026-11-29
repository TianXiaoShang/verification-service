export const formatFen = value => (value / 100).toFixed(2);

export const requiresSeatSelection = (seatMode, row) =>
    seatMode === 0 && row.is_selection == 0;

export const getSourcePartitions = order => {
    if (Number(order.seat_mode) === 1) {
        return [{ part_id: Number(order.part_id), name: order.part_name, quantity: Number(order.number) }];
    }
    const bundle = order.ext && order.ext.auto_seat_bundle;
    if (bundle) {
        const quantity = Number(bundle.quantity);
        return [{
            part_id: Number(bundle.part_id), name: bundle.name, type: 1,
            quantity, real_quantity: quantity * Number(bundle.people),
        }];
    }
    const partitions = [];
    order.seats.forEach(seat => {
        const partId = Number(seat.part_id);
        let partition = partitions.find(item => item.part_id === partId);
        if (!partition) {
            partition = { part_id: partId, name: seat.part_name, type: 0, quantity: 0, real_quantity: 0 };
            partitions.push(partition);
        }
        partition.quantity++;
        partition.real_quantity++;
    });
    return partitions;
};

export const showChangeError = error => {
    uni.showToast({
        title: error.errMsg ? '网络异常，请稍后重试' : error.message,
        icon: 'none',
    });
};

const requestKey = (cinemaId, orderId) => `ORDER_CHANGE_REQUEST_${cinemaId}_${orderId}`;

// 同一组改签参数的重试沿用请求号，包括退出确认页后重新进入。
export const getChangeRequestId = params => {
    const key = requestKey(params.cinema_id, params.order_id);
    const signature = JSON.stringify(params);
    let requests = uni.getStorageSync(key);
    if (!requests) requests = {};
    if (requests[signature]) {
        return requests[signature];
    }
    const requestId = 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, char => {
        const value = Math.floor(Math.random() * 16);
        return (char === 'x' ? value : (value & 3) | 8).toString(16);
    });
    requests[signature] = requestId;
    uni.setStorageSync(key, requests);
    return requestId;
};

export const clearChangeRequestId = (cinemaId, orderId) => {
    uni.removeStorageSync(requestKey(cinemaId, orderId));
};
