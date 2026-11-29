<template>
    <div class="page-box change-page change-confirm-page">
        <loading />
        <template v-if="order && selection">
            <div class="change-card confirm-title-card">
                <div class="confirm-title">{{ order.film_title }}</div>
                <span v-if="selection.description" class="description-link" @click="showDescription">改签说明</span>
            </div>
            <div class="change-card comparison-card">
                <div class="comparison-section">
                    <div class="comparison-header">
                        <span class="comparison-label">原订单</span>
                        <span v-if="preview" class="source-price">票面价值 ¥{{ formatFen(preview.source_value_fen) }}</span>
                    </div>
                    <div class="session-time source-time">{{ moment(order.entrance_time * 1000).format('YYYY/MM/DD HH:mm') }}</div>
                    <div class="source-venue">{{ order.hall_title }}</div>
                    <div class="source-seats">{{ sourcePartitionName }}</div>
                    <div class="source-seats">{{ order.seats.map(seat => seat.name).join('、') }}</div>
                </div>
                <div v-if="preview" class="comparison-section target-section">
                    <div class="comparison-header">
                        <span class="comparison-label target-label">改签后</span>
                        <span class="target-quantity">{{ preview.quantity }}份 · {{ preview.real_quantity }}人</span>
                    </div>
                    <div class="session-time">{{ moment(preview.row.entrance_time * 1000).format('YYYY/MM/DD HH:mm') }}</div>
                    <div v-for="partition in selection.partitions" :key="partition.part_id" class="detail-row">
                        <span class="detail-label">票档</span>
                        <span class="detail-value">{{ partition.name }} ×{{ partition.quantity }}{{ partition.type === 1 ? '套' : '张' }}</span>
                    </div>
                    <div v-if="seatNames.length" class="detail-row">
                        <span class="detail-label">座位</span>
                        <span class="detail-value">{{ seatNames.join('、') }}</span>
                    </div>
                    <div class="detail-row price-row">
                        <span class="detail-label">票面价值</span>
                        <span class="detail-value">¥{{ formatFen(preview.target_value_fen) }}</span>
                    </div>
                </div>
                <div v-else-if="previewLoading" class="target-section">
                    <u-skeleton :loading="true" :title="true" :rows="3"></u-skeleton>
                </div>
            </div>
        </template>
        <div v-if="order && preview" class="change-footer confirm-footer">
            <div v-if="preview" class="confirm-payment">
                <span>本次支付</span>
                <span class="payment-total"><span class="payment-symbol">¥</span>0.00</span>
            </div>
            <div class="confirm-actions">
                <div class="confirm-action">
                    <u-button shape="circle" color="#fff" text="重新选择" :disabled="submitting || confirming"
                        :customStyle="{ width: '100%', height: '44px', margin: 0, border: '1px solid #FF214C', color: '#FF214C' }" @click="reselect">
                    </u-button>
                </div>
                <div class="confirm-action">
                    <u-button shape="circle" color="#FF214C" text="确认改签" :loading="submitting || previewLoading"
                        :disabled="!preview || submitting || confirming || previewLoading || preview.can_submit !== 1 || completed"
                        :customStyle="{ width: '100%', height: '44px', margin: 0 }" @click="confirmChange">
                    </u-button>
                </div>
            </div>
        </div>
    </div>
</template>

<script>
import { formatFen, getSourcePartitions, requiresSeatSelection, showChangeError, getChangeRequestId, clearChangeRequestId } from './util';

export default {
    data() {
        return {
            orderId: 0,
            cinemaId: 0,
            selection: null,
            seatMarks: '',
            seatNames: [],
            order: null,
            preview: null,
            previewLoading: false,
            submitting: false,
            confirming: false,
            completed: false,
            pageActive: true,
            formatFen,
        };
    },
    computed: {
        isSelectSeat() {
            return !!this.selection && requiresSeatSelection(this.selection.seat_mode, this.selection.row);
        },
        sourcePartitionName() {
            if (!this.order) return '';
            return getSourcePartitions(this.order).map(partition => `${partition.name} ×${partition.quantity}`).join('、');
        },
        params() {
            if (!this.selection) return null;
            const params = { cinema_id: this.cinemaId, order_id: this.orderId, row_id: this.selection.row.id };
            if (this.isSelectSeat) {
                params.seat_num = this.seatMarks;
            } else {
                params.part_id = this.selection.partitions[0].part_id;
                params.number = this.selection.partitions[0].quantity;
            }
            return params;
        },
    },
    onLoad(options) {
        this.orderId = Number(options.order_id);
        this.cinemaId = Number(options.cinema_id);
        this.selection = JSON.parse(decodeURIComponent(options.selection));
        if (this.isSelectSeat) {
            this.seatMarks = decodeURIComponent(options.seat_num);
            this.seatNames = JSON.parse(decodeURIComponent(options.seat_names));
        }
        this.waitLogin().then(async () => {
            try {
                const detail = await this.request('order.show', {
                    cinema_id: this.cinemaId, order_id: this.orderId, _showErrorToast: false,
                });
                if (!this.pageActive) return;
                if (detail.change_info) {
                    this.openOrder(detail.change_info.active_order_id);
                    return;
                }
                this.order = detail.order;
                await this.loadPreview();
            } catch (error) {
                if (this.pageActive) showChangeError(error);
            }
        });
    },
    onUnload() {
        this.pageActive = false;
    },
    methods: {
        async loadPreview() {
            this.previewLoading = true;
            this.preview = null;
            try {
                const { cinema_id, ...params } = this.params;
                const preview = await this.request('change.preview&cinema_id=' + cinema_id, {
                    ...params, _showLoading: false, _showErrorToast: false,
                }, 'POST');
                if (!this.pageActive) return;
                this.preview = preview;
                if (this.preview.can_submit !== 1) {
                    this.myMessage(this.preview.reason);
                }
            } catch (error) {
                if (this.pageActive) showChangeError(error);
            } finally {
                this.previewLoading = false;
            }
        },
        showDescription() {
            uni.showModal({ title: '改签说明', content: this.selection.description, showCancel: false });
        },
        confirmChange() {
            if (this.submitting || this.confirming || this.previewLoading || this.completed) return;
            if (!this.preview || this.preview.can_submit !== 1) return;
            this.confirming = true;
            uni.showModal({
                title: '确认改签',
                content: '改签成功后不支持退款或再次改签，是否确认？',
                confirmText: '确认改签',
                success: result => { if (result.confirm) this.submit(); },
                complete: () => { this.confirming = false; },
            });
        },
        async submit() {
            if (this.submitting || this.completed) return;
            this.submitting = true;
            try {
                const { cinema_id, ...params } = this.params;
                const result = await this.request('change.submit&cinema_id=' + cinema_id, {
                    ...params,
                    request_id: getChangeRequestId(this.params),
                    _showLoading: false,
                    _showErrorToast: false,
                }, 'POST');
                this.completed = true;
                clearChangeRequestId(this.cinemaId, this.orderId);
                if (!this.pageActive) return;
                this.openOrder(result.new_order_id);
                this.myMessage('改签成功');
            } catch (error) {
                if (this.pageActive) showChangeError(error);
            } finally {
                this.submitting = false;
            }
        },
        reselect() {
            if (this.submitting || this.confirming) return;
            const pages = getCurrentPages();
            if (pages.length > 1 && pages[pages.length - 2].route === 'order/change/index') {
                uni.navigateBack();
            } else {
                uni.redirectTo({ url: `/order/change/index?order_id=${this.orderId}&cinema_id=${this.cinemaId}` });
            }
        },
        openOrder(orderId) {
            uni.redirectTo({ url: `/order/detail/index?order_id=${orderId}&cinema_id=${this.cinemaId}` });
        },
    },
};
</script>

<style lang="scss" scoped>
@import './style.scss';

.change-confirm-page {
    padding-top: 12px;
    padding-bottom: calc(150px + env(safe-area-inset-bottom));

    .change-card {
        padding: 18px 16px;
        margin-bottom: 12px;
        border-radius: 12px;
    }
}

.confirm-title-card { display: flex; align-items: flex-start; gap: 12px; }
.confirm-title { flex: 1; min-width: 0; color: #333; font-size: 16px; font-weight: 600; line-height: 24px; word-break: break-word; }
.description-link { flex-shrink: 0; padding: 3px 0; color: #33ABF4; font-size: 12px; line-height: 18px; }

.comparison-header { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.comparison-label { flex-shrink: 0; padding: 3px 8px; border-radius: 4px; background: #F3F4F7; color: #909399; font-size: 12px; line-height: 18px; }
.source-price,
.target-quantity { color: #999; font-size: 12px; line-height: 18px; text-align: right; }
.session-time { margin-top: 12px; color: #333; font-size: 18px; font-weight: 600; line-height: 26px; }
.source-time { color: #666; font-size: 15px; line-height: 22px; }
.source-venue { margin-top: 6px; color: #999; font-size: 12px; line-height: 20px; word-break: break-word; }
.source-seats { margin-top: 6px; color: #666; font-size: 13px; line-height: 21px; word-break: break-word; }
.target-section { margin-top: 18px; padding-top: 18px; border-top: 1px solid #F1F2F5; }
.target-label { background: #FFF0F3; color: #FF214C; }
.detail-row { display: flex; align-items: baseline; margin-top: 10px; font-size: 14px; line-height: 22px; }
.detail-label { flex-shrink: 0; width: 64px; margin-right: 12px; color: #999; font-size: 13px; }
.detail-value { flex: 1; min-width: 0; color: #333; word-break: break-word; }
.price-row { margin-top: 16px; padding-top: 12px; border-top: 1px solid #F5F6F8; }
.price-row .detail-value { text-align: right; }

.confirm-footer { display: block; }
.confirm-payment { display: flex; align-items: baseline; justify-content: space-between; margin-bottom: 12px; color: #666; font-size: 14px; line-height: 28px; }
.payment-total { color: #FF214C; font-size: 24px; font-weight: 600; }
.payment-symbol { margin-right: 3px; font-size: 14px; font-weight: 400; }
.confirm-actions { display: flex; gap: 12px; }
.confirm-action { flex: 1; min-width: 0; }
</style>
