<template>
    <div class="page-box bg-white box-border" v-if="webViewUrl">
        <web-view :src="webViewUrl"></web-view>
    </div>
</template>

<script>
import { getToken } from "@/util";
import { getBaseUrl } from "@/util/base";

export default {
    data() {
        return {
            webViewUrl: '',   // h5访问全路径

            id: '',
            currentPartId: '',

            domain: '',
            h5ReqBasePath: '',
            baseHttpUrl: '',

            isLoad: false,
            orderData: {},
            changeData: null,
        }
    },
    onShow() {
        // 授权回来要重新打开webview，同时更新了授权状态
        // 第一次肯定load先执行，因为是异步
        if (this.isLoad) {
            this.getWebViewFullUrl();
        }
    },
    onLoad(options) {
        console.log(options, 'ht-seat-options');
        this.orderData = options;
        if (options.mode === 'change') {
            this.changeData = JSON.parse(decodeURIComponent(options.change_data));
        }
        // 确保已经登录完成
        this.waitLogin().then(() => {
            // 获取基础参数
            this.currentPartId = options.activePartId || '';
            // 通过getBaseUrl拿到当前请求路径url。
            const baseUrl = getBaseUrl();   // 如： https://6test.djlnet.com.cn/app/theater_new_api.php?i=1&cinemaid=4&r=  || https://movie.djlcom.net/app/theater_new_api.php?i=1&cinemaid=4&r=

            // 取出域名和h5请求所需要的基础路径
            const paths = baseUrl.split('/');
            this.domain = paths.slice(0, 3).join('/');   // 域名  https://6test.djlnet.com.cn
            this.h5ReqBasePath = paths.splice(3, paths.length - 1).join('/');   // 比如:  /app/theater_new_api.php?i=1&cinemaid=4&r=
            this.request('seat.version').then((res) => {
                // 最终的基础路径
                this.baseHttpUrl = `${this.domain}/addons/${res.version}/#/center`;
                // 开始生成url
                this.getWebViewFullUrl();
                this.isLoad = true;
            });
        })
    },
    methods: {
        getWebViewFullUrl() {
            this.webViewUrl = '';
            // 加上携带参数
            let query = `?token=${encodeURIComponent(getToken())}&order_id=${this.orderData.order_id}&coupon_id=${this.orderData.coupon_id}&isCouponMode=${this.orderData.isCouponMode}&cinema_id=${this.orderData.cinema_id}&film_id=${this.orderData.film_id}&curDate=${this.orderData.curDate}&row_id=${this.orderData.row_id}&part_id=${this.orderData.part_id}&seatNum=${this.orderData.seatNum}&domain=${encodeURIComponent(this.domain)}&basePath=${encodeURIComponent('/' + this.h5ReqBasePath)}`;
            if (this.orderData.redeem_all == 1) {
                query += `&redeem_all=1&minSeats=${this.orderData.minSeats}`;
            }
            if (this.orderData.mode === 'change') {
                const params = {
                    mode: 'change',
                    token: getToken(),
                    order_id: this.orderData.order_id,
                    cinema_id: this.orderData.cinema_id,
                    change_data: JSON.stringify(this.changeData),
                    domain: this.domain,
                    basePath: '/' + this.h5ReqBasePath,
                };
                query = '?' + Object.keys(params).map(key => `${key}=${encodeURIComponent(params[key])}`).join('&');
            }
            setTimeout(() => {
                // 打开webview
                this.webViewUrl = this.baseHttpUrl + query;
                console.log(this.webViewUrl, this.h5ReqBasePath, '------------------------baseUrl------------------------');
            }, 100)
        }
    }
};
</script>