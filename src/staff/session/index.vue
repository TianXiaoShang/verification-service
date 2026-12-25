<template>
    <div class="page-box bg-gray-bg p-20px pt-0 box-border">
        <loading />
        <!-- tabs -->
        <u-tabs :current="tabIndex" :list="dateList" @click="changeTab" lineColor="#FF214C"
            :itemStyle="{ height: '42px' }"
            :activeStyle="{ color: '#333', fontWeight: 'bold', transform: 'scale(1.05)' }"
            :inactiveStyle="{ color: '#999999', transform: 'scale(1)' }"></u-tabs>

        <!-- tab内容 -->
        <div class="w-full box-border">
            <div v-if="!dateList || !dateList.length" class="mt-10px">
                <u-empty mode="order" text="暂无场次安排" icon="http://cdn.uviewui.com/uview/empty/order.png">
                </u-empty>
            </div>
            <div v-else-if="!timeDataList.length" class="mt-10px">
                <u-empty mode="order" text="暂无场次数据" icon="http://cdn.uviewui.com/uview/empty/order.png">
                </u-empty>
            </div>
            <!-- 订单列表 -->
            <template v-if="timeDataList && timeDataList.length">
                <scroll-view scroll-y="true" class="pt-10px box-border" style="height: calc(100vh - 42px - 20px);"
                    @scrolltolower="searchScrollLower">
                    <div @click="toPath('/staff/check/index?id=' + item.id  + '&cinema_id=' + options.cinema_id + '&staff_id=' + options.staff_id)"
                        class="session-card bg-white rounded-lg box-border p-18px mb-12px"
                        v-for="(item, index) in timeDataList"
                        :key="index">
                        <div class="flex justify-between items-center mb-12px">
                            <div class="session-time text-24px font-semibold text-red">
                                {{ moment(item.entrance_time * 1000).format('HH:mm') }}
                            </div>
                            <div class="session-status text-12px"
                                :class="{ 'session-status-pending': item.state == 1, 'session-status-active': item.state == 2 }">
                                {{ status[Number(item.state)] }}
                            </div>
                        </div>
                        <div class="session-title text-gray-333 text-17px font-semibold mb-8px">
                            {{ item.film_title }}
                        </div>
                        <div class="session-venue text-gray-666 text-13px leading-5">
                            {{ item.ext.hall_title }}
                        </div>
                        <div class="text-gray-999 text-12px leading-5">{{ item.ext.type_title }}</div>
                        <div class="session-rule mt-14px pt-12px text-gray-999 text-12px leading-5">
                            {{ item.scan }}
                        </div>
                    </div>
                </scroll-view>
            </template>
        </div>
    </div>
</template>

<script>
export default {
    data() {
        return {
            tabIndex: 0,
            dateList: [],
            timeDataList: [],
            originDateList: [],
            status: ['', '未开始', '检票中', '已结束'],
            options: {},
        }
    },
    onLoad(options) {
        this.options = options;
        // 确保已经登录完成
        this.waitLogin().then(() => {
            this.request('staff.row.index', {cinema_id: options.cinema_id, staff_id: options.staff_id}).then(res => {
                this.originDateList = res.data || [];
                // tab数据
                this.dateList = this.originDateList.map(el => {
                    return {
                        name: el.title.split('年')[1]
                    }
                })
                this.getData();
            })
        });
    },
    methods: {
        changeTab(e) {
            this.tabIndex = e.index;
            this.timeDataList = [];
            this.myCurrentPage = 1;
            this.getData();
        },
        getData() {
            if (!this.dateList[this.tabIndex] || !this.originDateList[this.tabIndex].date) {
                return;
            }
            this.request("staff.row.list", {
                cinema_id: this.options.cinema_id, 
                staff_id: this.options.staff_id,
                date: this.originDateList[this.tabIndex].date,
                page: this.myCurrentPage,
            }).then(res => {
                let { total, data } = res;
                data = data || []
                this.timeDataList = [...this.timeDataList, ...data];
                this.myCurrentPage++;
                this.pageFinish = this.timeDataList.length >= Number(total || 0);
            }, () => {
                this.pageFinish = true;
            })
        },
        searchScrollLower() {
            if (this.pageFinish) {
                return;
            }
            this.getData();
        },
    },
};
</script>

<style lang="scss" scoped>
.session-card {
    border: 1px solid #f0f1f3;
    box-shadow: 0 3px 14px rgba(31, 35, 41, 0.03);
}

.session-time {
    line-height: 30px;
}

.session-status {
    flex-shrink: 0;
    padding: 4px 10px;
    border-radius: 6px;
    color: #999;
    background: #f5f5f5;
    line-height: 18px;
}

.session-status-pending {
    color: #c77813;
    background: #fff5e8;
}

.session-status-active {
    color: #159b70;
    background: #eaf9f2;
}

.session-title {
    line-height: 26px;
    word-break: break-all;
}

.session-venue {
    word-break: break-all;
}

.session-rule {
    border-top: 1px solid #f2f2f2;
}
</style>
