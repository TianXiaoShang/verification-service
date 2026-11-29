<template>
    <div class="page-box change-page change-selection-page">
        <loading />
        <template v-if="loaded">
            <div class="change-card source-order">
                <div class="source-header">
                    <span class="source-label">原订单</span>
                    <span v-if="qualification.description" class="description-link" @click="showDescription">改签说明</span>
                </div>
                <div class="source-title">{{ order.film_title }}</div>
                <div class="source-details">
                    <div class="source-detail">
                        <span class="source-label">原场次</span>
                        <span class="source-detail-value">{{ moment(order.entrance_time * 1000).format('YYYY/MM/DD HH:mm') }}</span>
                    </div>
                    <div class="source-detail">
                        <span class="source-label">原票档</span>
                        <span class="source-detail-value">{{ sourcePartitionName }}</span>
                    </div>
                </div>
                <div class="source-venue">{{ order.hall_title }}</div>
                <div class="source-quantity">
                    <span class="source-label">改签数量</span>
                    <span>{{ qualification.quantity }}份 · {{ qualification.real_quantity }}人</span>
                </div>
            </div>

            <div class="overflow-hidden pt-10px box-border w-full" v-if="dates.length">
                <div class="text-12px leading-17px">
                    <span class="text-gray-333">日期</span>
                </div>
                <scroll-view scroll-x :scroll-with-animation="true"
                    class="mb-6px text-gray-333 w-full box-border whitespace-nowrap">
                    <div v-for="(date, index) in dates" :key="date.key" @click="selectDate(date.key)"
                        :class="{ active: selectedDate === date.key, 'mr-8px': index !== dates.length - 1 }"
                        style="background-color: #F7F8FC; border-color: #C8CAD5"
                        class="w-80px my-10px h-40px rounded-8px border border-solid box-border inline-flex flex-col items-center justify-center">
                        <span class="text-12px leading-17px">{{ date.week }}</span>
                        <span class="text-12px leading-14px">{{ date.title }}</span>
                    </div>
                </scroll-view>

                <template v-if="dateRows.length">
                    <div class="text-12px leading-17px mb-10px">
                        <span class="text-gray-333">场次</span>
                    </div>
                    <div class="mb-8px text-gray-333 flex flex-wrap gap-x-8px">
                        <div v-for="row in dateRows" :key="row.id" class="max-w-full">
                            <div @click="selectRow(row)"
                                :class="{ active: selectedRow && selectedRow.id === row.id, disabled: row.sell !== 1 }"
                                style="background-color: #F7F8FC; border-color: #C8CAD5"
                                class="mb-8px px-8px min-h-40px max-w-full rounded-8px relative overflow-hidden border border-solid box-border inline-flex items-center">
                                <span class="text-13px leading-18px min-w-0 break-words py-6px">{{ row.date_title }}</span>
                            </div>
                        </div>
                    </div>
                </template>

                <template v-if="selectedRow">
                    <div class="text-12px leading-17px mb-10px flex justify-between">
                        <span class="text-gray-333">票档</span>
                    </div>
                    <u-skeleton v-if="partitionLoading" :loading="true" :title="false" :rows="2"></u-skeleton>
                    <div v-else class="mb-8px text-gray-333 flex flex-wrap gap-x-8px">
                        <div v-for="partition in partitions" :key="partition.part_id"
                            style="background-color: #F7F8FC; border-color: #C8CAD5"
                            class="active mb-8px px-8px min-h-40px min-w-68px max-w-full box-border rounded-8px border border-solid inline-flex items-center relative">
                            <div class="min-w-0">
                                <div class="flex items-center justify-start flex-wrap py-6px">
                                    <span class="text-13px leading-18px min-w-0 break-words">{{ partition.name }}</span>
                                    <span v-if="partition.part_id !== 0" class="text-13px leading-18px text-red ml-3px whitespace-nowrap">¥{{ formatFen(partition.price_fen) }}</span>
                                    <span class="text-13px leading-18px ml-5px whitespace-nowrap">×{{ partition.quantity }}{{ partition.type === 1 ? '套' : '张' }}</span>
                                </div>
                            </div>
                        </div>
                    </div>
                </template>
            </div>

            <div class="change-footer">
                <div class="selection-summary">
                    <div v-if="partitions.length" class="summary-partition">{{ partitions.map(partition => partition.name).join('、') }}</div>
                </div>
                <u-button shape="circle" color="#FF214C" :customStyle="{ width: '120px', height: '44px', margin: 0 }"
                    :disabled="qualification.enabled !== 1 || checkingEligibility || !partitions.length || partitionLoading || navigating" :loading="navigating"
                    :text="isSelectSeat ? '去选座' : '去下单'" @click="next">
                </u-button>
            </div>
        </template>
    </div>
</template>

<script>
import { formatFen, getSourcePartitions, requiresSeatSelection, showChangeError } from './util';

export default {
    data() {
        return {
            orderId: 0,
            cinemaId: 0,
            order: null,
            qualification: null,
            checkingEligibility: false,
            rows: [],
            selectedDate: '',
            selectedRow: null,
            targetRow: null,
            seatMode: null,
            partitions: [],
            partitionLoading: false,
            partitionRequest: 0,
            loaded: false,
            navigating: false,
            pageActive: true,
            formatFen,
        };
    },
    computed: {
        isSelectSeat() {
            return !!this.targetRow && requiresSeatSelection(this.seatMode, this.targetRow);
        },
        sourcePartitionName() {
            if (!this.order) return '';
            return this.sourcePartitions.map(partition => `${partition.name} ×${partition.quantity}`).join('、');
        },
        sourcePartitions() {
            return this.order ? getSourcePartitions(this.order) : [];
        },
        dates() {
            const dates = [];
            this.rows.forEach(row => {
                const time = this.moment(row.entrance_time * 1000);
                const key = time.format('YYYY-MM-DD');
                if (!dates.some(date => date.key === key)) {
                    dates.push({ key, title: time.format('MM/DD'), week: '周' + '日一二三四五六'[time.day()] });
                }
            });
            return dates;
        },
        dateRows() {
            return this.rows.filter(row => this.moment(row.entrance_time * 1000).format('YYYY-MM-DD') === this.selectedDate);
        },
    },
    onLoad(options) {
        this.orderId = Number(options.order_id);
        this.cinemaId = Number(options.cinema_id);
        this.waitLogin().then(() => this.loadData());
    },
    onShow() {
        if (this.loaded) this.checkEligibility().catch(error => { if (this.pageActive) showChangeError(error); });
    },
    onUnload() {
        this.pageActive = false;
        this.partitionRequest++;
    },
    methods: {
        async loadData() {
            this.$store.commit('SHOW_LOADING', '');
            const params = { order_id: this.orderId, cinema_id: this.cinemaId, _showLoading: false, _showErrorToast: false };
            try {
                if (!await this.checkEligibility()) return;
                const [detail, rows] = await Promise.all([
                    this.request('order.show', { ...params }),
                    this.request('change.rows', { ...params }),
                ]);
                if (!this.pageActive) return;
                if (detail.change_info) {
                    this.openOrder(detail.change_info.active_order_id);
                    return;
                }
                this.order = detail.order;
                if (!this.sourcePartitions.length ||
                    this.sourcePartitions.reduce((sum, partition) => sum + partition.quantity, 0) !== Number(this.qualification.quantity) ||
                    (Number(this.order.seat_mode) === 0 &&
                        this.sourcePartitions.reduce((sum, partition) => sum + partition.real_quantity, 0) !== Number(this.qualification.real_quantity))) {
                    this.myMessage('原订单票档与数量信息不一致，暂无法改签');
                    return;
                }
                this.rows = rows.list;
                this.loaded = true;
                if (!this.rows.length) {
                    uni.showModal({ title: '提示', content: '暂无可改签场次', showCancel: false, success: () => this.openOrder() });
                    return;
                }
                const first = this.rows.find(row => row.sell === 1);
                if (first) {
                    this.selectedDate = this.moment(first.entrance_time * 1000).format('YYYY-MM-DD');
                    await this.selectRow(first);
                } else {
                    this.selectedDate = this.dates[0].key;
                }
            } catch (error) {
                if (this.pageActive) showChangeError(error);
            } finally {
                this.$store.commit('HIDE_LOADING');
            }
        },
        async checkEligibility() {
            if (this.checkingEligibility) return false;
            this.checkingEligibility = true;
            try {
                const qualification = await this.request('change.index', {
                    order_id: this.orderId, cinema_id: this.cinemaId, _showLoading: false, _showErrorToast: false,
                });
                if (!this.pageActive) return false;
                this.qualification = qualification;
                if (qualification.enabled === 1) return true;
                uni.showModal({
                    title: '暂不可改签',
                    content: qualification.reason,
                    showCancel: false,
                    success: () => this.openOrder(qualification.changed_order_id > 0 ? qualification.changed_order_id : this.orderId),
                });
                return false;
            } finally {
                this.checkingEligibility = false;
            }
        },
        openOrder(orderId = this.orderId) {
            uni.redirectTo({ url: `/order/detail/index?order_id=${orderId}&cinema_id=${this.cinemaId}` });
        },
        showDescription() {
            uni.showModal({ title: '改签说明', content: this.qualification.description, showCancel: false });
        },
        selectDate(key) {
            if (key === this.selectedDate) return;
            this.selectedDate = key;
            this.selectedRow = null;
            this.targetRow = null;
            this.seatMode = null;
            this.partitions = [];
            this.partitionLoading = false;
            this.partitionRequest++;
            const first = this.dateRows.find(row => row.sell === 1);
            if (first) this.selectRow(first);
        },
        async selectRow(row) {
            if (row.sell !== 1) {
                this.myMessage('该场次暂不可选择');
                return;
            }
            this.selectedRow = row;
            this.targetRow = null;
            this.seatMode = null;
            this.partitions = [];
            this.partitionLoading = true;
            const requestId = ++this.partitionRequest;
            try {
                const result = await this.request('change.partitions', {
                    cinema_id: this.cinemaId, order_id: this.orderId, row_id: row.id,
                    _showLoading: false, _showErrorToast: false,
                });
                if (requestId !== this.partitionRequest) return;
                this.targetRow = result.row;
                this.seatMode = result.seat_mode;
                if (this.sourcePartitions.length > 1 && !this.isSelectSeat) {
                    this.myMessage('多票档订单仅支持手动选座改签，请选择其他场次');
                    return;
                }
                const partitions = [];
                for (const source of this.sourcePartitions) {
                    // 无分区座位按原座位组计数，不要求存在 ID 为 0 的销售票档。
                    if (this.isSelectSeat && source.type === 0 && source.part_id === 0) {
                        partitions.push({ ...source });
                        continue;
                    }
                    const target = result.list.find(partition => partition.part_id === source.part_id);
                    if (!target) {
                        this.myMessage('该场次缺少原订单票档，请选择其他场次');
                        return;
                    }
                    if ((this.isSelectSeat && target.type !== 0) ||
                        (Number(this.order.seat_mode) === 0 && source.type !== target.type)) {
                        this.myMessage('该票档组合暂不支持改签，请选择其他场次');
                        return;
                    }
                    if (this.seatMode === 0 && target.type === 1 && target.bind_part_id === 0) {
                        this.myMessage('该套票配置异常，请联系商家');
                        return;
                    }
                    partitions.push({
                        ...target,
                        quantity: source.quantity,
                        real_quantity: this.isSelectSeat ? source.quantity : Number(this.qualification.real_quantity),
                    });
                }
                this.partitions = partitions;
            } catch (error) {
                if (requestId === this.partitionRequest) showChangeError(error);
            } finally {
                if (requestId === this.partitionRequest) this.partitionLoading = false;
            }
        },
        next() {
            if (this.qualification.enabled !== 1 || this.checkingEligibility || !this.partitions.length || this.partitionLoading || this.navigating) return;
            this.navigating = true;
            const selection = encodeURIComponent(JSON.stringify({
                row: {
                    id: this.targetRow.id,
                    entrance_time: this.targetRow.entrance_time,
                    end_time: this.targetRow.end_time,
                    seat_random: this.targetRow.seat_random,
                    is_selection: this.targetRow.is_selection,
                    date_title: this.selectedRow.date_title,
                },
                seat_mode: this.seatMode,
                partitions: this.partitions,
                quantity: Number(this.qualification.quantity),
                real_quantity: Number(this.qualification.real_quantity),
                description: this.qualification.description,
                film_title: this.order.film_title,
            }));
            const query = `order_id=${this.orderId}&cinema_id=${this.cinemaId}`;
            const url = this.isSelectSeat
                ? `/pages/h5-seat/index?${query}&mode=change&change_data=${selection}`
                : `/order/change/confirm?${query}&selection=${selection}`;
            uni.navigateTo({ url, complete: () => { this.navigating = false; } });
        },
    },
};
</script>

<style lang="scss" scoped>
@import './style.scss';

.change-selection-page {
    padding-top: 12px;

    .change-card {
        padding: 18px 16px;
        margin-bottom: 12px;
        border-radius: 12px;
    }
}

.source-header,
.source-quantity {
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-size: 13px;
    line-height: 20px;
}

.source-label { color: #999; }
.description-link { flex-shrink: 0; color: #33ABF4; }

.source-title {
    margin-top: 10px;
    color: #333;
    font-size: 16px;
    font-weight: 600;
    line-height: 24px;
    word-break: break-word;
}

.source-details { margin-top: 10px; }
.source-detail { display: flex; align-items: baseline; color: #333; font-size: 13px; line-height: 22px; }
.source-detail + .source-detail { margin-top: 6px; }
.source-detail .source-label { flex: 0 0 40px; margin-right: 10px; }
.source-detail-value { flex: 1; min-width: 0; word-break: break-word; }
.source-venue { margin-top: 8px; color: #999; font-size: 12px; line-height: 20px; }
.source-quantity { margin-top: 14px; padding-top: 12px; border-top: 1px solid #F3F3F3; color: #333; }

.active {
    background-color: #F7F8FC !important;
    border-color: #FF214C !important;
    color: #FF214C !important;
    font-weight: 500;
}

.disabled {
    color: #BFC0C7 !important;
    border-color: #E5E5EB !important;
    background-color: #F7F8FC !important;

    span { color: #BFC0C7 !important; }
}

.selection-summary { flex: 1; min-width: 0; }
.summary-partition { overflow: hidden; white-space: nowrap; text-overflow: ellipsis; font-size: 14px; line-height: 20px; color: #333; }
</style>
